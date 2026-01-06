import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { MongoClient, ServerApiVersion } from 'mongodb';
import { chat } from '@tanstack/ai';
import { createPackageDef } from './tools.js';
import { geminiText } from "@tanstack/ai-gemini";

dotenv.config();

const app = express();
const port = 3000;

app.use(express.json());
app.use(cors());

const uri = `mongodb+srv://${process.env.DB}:${process.env.password}@cluster0.hwuf8vx.mongodb.net/?appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();
    const db = client.db("ispDB");
    const usersCollection = db.collection("users");
    const packagesCollection = db.collection("packages");

    // --------------------- Routes ---------------------
    app.post('/register', async (req, res) => {
      try {
        const user = req.body;

        if (!user.email) {
          return res.status(400).send({ message: "Email is required" });
        }

        const existingUser = await usersCollection.findOne({ email: user.email });

        if (existingUser) {
          return res.send({ message: "User already exists" });
        }

        const result = await usersCollection.insertOne({
          ...user,
          role: "user",
          createdAt: new Date()
        });

        res.send({
          success: true,
          insertedId: result.insertedId
        });

      } catch (error) {
        res.status(500).send({ error: error.message });
      }
    });

    app.get('/admin-checker', async (req, res) => {
      try {
        const email = req.query.email;

        if (!email) {
          return res.status(400).send({ message: "Email query required" });
        }

        const user = await usersCollection.findOne({ email });
        const isAdmin = user?.role === "admin";

        res.send({ admin: isAdmin });

      } catch (error) {
        res.status(500).send({ error: error.message });
      }
    });

    app.get('/packages', async (req, res) => {
      try {
        const packages = await packagesCollection.find().toArray();
        res.send(packages);
      } catch (error) {
        res.status(500).send({ error: error.message });
      }
    });

    // --------------------- TanStack AI Tool ---------------------
    const createPackage = createPackageDef.server(
      async ({ pack, userType, priceBDT, download, lock, bandWidth, isPopular }) => {
        const result = await packagesCollection.insertOne({
          pack,
          userType,
          priceBDT,
          download,
          lock,
          bandWidth,
          isPopular,
          createdAt: new Date(),
        });

        return {
          success: true,
          id: result.insertedId.toString(),
        };
      }
    );

async function runPackageAutomation(prompt) {
  try {
    const stream = await chat({
      adapter: geminiText("gemini-2.5-flash", {
        apiKey: process.env.GEMINI_API_KEY,
      }),
      messages: [
        {
          role: "system",
          content: `
You are an AI automation agent.
You MUST use tools to manage ISP packages.
Decide whether to create, update, or delete packages.
Never respond with text explanations.
          `,
        },
        { role: "user", content: prompt },
      ],
      tools: [createPackage],
    });

    let finalResult;

    for await (const chunk of stream) {
      if (chunk.toolResults?.length) {
        finalResult = chunk.toolResults[0].result;
      }
    }

    return finalResult;
  } catch (error) {
    console.error(error);
    throw error;
  }
}


app.post('/package', async (req, res) => {
  try {
    const { prompt } = req.body;

    const result = await runPackageAutomation(prompt);

    res.json({
      success: true,
      data: result,
      message: "Package created successfully"
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Create failed' });
  }
});


    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // await client.close();
  }
}
run().catch(console.dir);

app.get('/', (req, res) => {
  res.send('Hello World!');
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
