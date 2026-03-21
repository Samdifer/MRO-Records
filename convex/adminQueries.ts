import { v } from "convex/values";
import { internalQuery } from "./_generated/server";

export const getAllAiPrompts = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("aiPrompts").collect();
  },
});
