import { toolDefinition } from '@tanstack/ai'
import { z } from 'zod'

export const createPackageDef = toolDefinition({
  name: "createPackage",
  description: "Creates a new ISP package in the database", 
  inputSchema: z.object({
    pack: z.string(),
    userType: z.string(),
    priceBDT: z.string(),
    download: z.string(),
    lock: z.string(),
    bandWidth: z.string(),
    isPopular: z.boolean(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    id: z.string(),
  }),
});


