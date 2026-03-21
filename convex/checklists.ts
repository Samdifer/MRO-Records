import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { ConvexError } from "convex/values";
import { getEffectiveUser, requireAdmin } from "./_helpers";
import { checklistType } from "./schema";

// ===== User-facing queries =====

export const getAll = query({
  args: {
    token: v.string(),
    checklistType: v.optional(checklistType),
    userId: v.optional(v.id("users")),
  },
  handler: async (ctx, { token, checklistType: type, userId: targetUserId }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);

    // Determine which user's completions to fetch
    const completionUserId =
      targetUserId && user.role === "admin" && !isImpersonating
        ? targetUserId
        : effectiveUser._id;

    // Get tabs (optionally filtered by type)
    let tabs;
    if (type) {
      tabs = await ctx.db
        .query("checklistTabs")
        .withIndex("by_checklistType", (q) => q.eq("checklistType", type))
        .collect();
    } else {
      tabs = await ctx.db.query("checklistTabs").collect();
    }
    tabs.sort((a, b) => a.order - b.order);

    // Get user completions
    const completions = await ctx.db
      .query("userChecklistCompletions")
      .withIndex("by_userId", (q) => q.eq("userId", completionUserId))
      .collect();
    const completionMap = new Map(
      completions.map((c) => [c.itemId.toString(), c])
    );

    // Build nested structure
    const result = [];
    for (const tab of tabs) {
      const sections = await ctx.db
        .query("checklistSections")
        .withIndex("by_tabId", (q) => q.eq("tabId", tab._id))
        .collect();
      sections.sort((a, b) => a.order - b.order);

      const sectionData = [];
      for (const section of sections) {
        const items = await ctx.db
          .query("checklistItems")
          .withIndex("by_sectionId", (q) => q.eq("sectionId", section._id))
          .collect();
        items.sort((a, b) => a.order - b.order);

        const itemData = items.map((item) => {
          const completion = completionMap.get(item._id.toString());
          return {
            ...item,
            completed: completion?.completed ?? false,
            completedAt: completion?.completedAt,
            completedByUserId: completion?.completedByUserId,
            recurrentTrainingDue: completion?.recurrentTrainingDue,
            notes: completion?.notes,
          };
        });

        sectionData.push({ ...section, items: itemData });
      }

      result.push({ ...tab, sections: sectionData });
    }

    return result;
  },
});

export const getTabsByType = query({
  args: { token: v.string(), checklistType: checklistType },
  handler: async (ctx, { token, checklistType: type }) => {
    await getEffectiveUser(ctx, token);
    const tabs = await ctx.db
      .query("checklistTabs")
      .withIndex("by_checklistType", (q) => q.eq("checklistType", type))
      .collect();
    return tabs.sort((a, b) => a.order - b.order);
  },
});

export const getSectionsByTab = query({
  args: { token: v.string(), tabId: v.id("checklistTabs") },
  handler: async (ctx, { token, tabId }) => {
    await getEffectiveUser(ctx, token);
    const sections = await ctx.db
      .query("checklistSections")
      .withIndex("by_tabId", (q) => q.eq("tabId", tabId))
      .collect();
    return sections.sort((a, b) => a.order - b.order);
  },
});

export const getItemsBySection = query({
  args: { token: v.string(), sectionId: v.id("checklistSections") },
  handler: async (ctx, { token, sectionId }) => {
    await getEffectiveUser(ctx, token);
    const items = await ctx.db
      .query("checklistItems")
      .withIndex("by_sectionId", (q) => q.eq("sectionId", sectionId))
      .collect();
    return items.sort((a, b) => a.order - b.order);
  },
});

export const getStatsByType = query({
  args: { token: v.string(), checklistType: checklistType },
  handler: async (ctx, { token, checklistType: type }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);

    const tabs = await ctx.db
      .query("checklistTabs")
      .withIndex("by_checklistType", (q) => q.eq("checklistType", type))
      .collect();

    let totalItems = 0;
    let completedItems = 0;

    for (const tab of tabs) {
      const sections = await ctx.db
        .query("checklistSections")
        .withIndex("by_tabId", (q) => q.eq("tabId", tab._id))
        .collect();

      for (const section of sections) {
        const items = await ctx.db
          .query("checklistItems")
          .withIndex("by_sectionId", (q) => q.eq("sectionId", section._id))
          .collect();

        for (const item of items) {
          if (!item.rescinded) {
            totalItems++;
            const completion = await ctx.db
              .query("userChecklistCompletions")
              .withIndex("by_userId_and_itemId", (q) =>
                q.eq("userId", effectiveUser._id).eq("itemId", item._id)
              )
              .first();
            if (completion?.completed) {
              completedItems++;
            }
          }
        }
      }
    }

    return { totalItems, completedItems };
  },
});

export const getCompletions = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const { effectiveUser } = await getEffectiveUser(ctx, token);
    return await ctx.db
      .query("userChecklistCompletions")
      .withIndex("by_userId", (q) => q.eq("userId", effectiveUser._id))
      .collect();
  },
});

// ===== Completion mutations =====

export const updateCompletion = mutation({
  args: {
    token: v.string(),
    itemId: v.id("checklistItems"),
    completed: v.boolean(),
    targetUserId: v.optional(v.id("users")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { token, itemId, completed, targetUserId, notes }) => {
    const { user, effectiveUser, isImpersonating } = await getEffectiveUser(ctx, token);

    // Determine the user to update completion for
    let completionUserId = effectiveUser._id;
    if (targetUserId && user.role === "admin" && !isImpersonating) {
      completionUserId = targetUserId;
    }

    // Check if item exists and if it's admin-only
    const item = await ctx.db.get(itemId);
    if (!item) throw new ConvexError("Checklist item not found");
    if (item.adminOnly && user.role !== "admin") {
      throw new ConvexError("This item can only be completed by an admin");
    }

    const now = Date.now();
    const recurrentTrainingDue = completed
      ? now + 12 * 30 * 24 * 60 * 60 * 1000
      : undefined;

    // Find existing completion
    const existing = await ctx.db
      .query("userChecklistCompletions")
      .withIndex("by_userId_and_itemId", (q) =>
        q.eq("userId", completionUserId).eq("itemId", itemId)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        completed,
        completedAt: completed ? now : undefined,
        completedByUserId:
          completionUserId !== user._id ? user._id : undefined,
        recurrentTrainingDue,
        notes,
      });
      return await ctx.db.get(existing._id);
    } else {
      const id = await ctx.db.insert("userChecklistCompletions", {
        userId: completionUserId,
        itemId,
        completed,
        completedAt: completed ? now : undefined,
        completedByUserId:
          completionUserId !== user._id ? user._id : undefined,
        recurrentTrainingDue,
        notes,
      });
      return await ctx.db.get(id);
    }
  },
});

// ===== Admin checklist management =====

export const createTab = mutation({
  args: {
    token: v.string(),
    checklistType: checklistType,
    name: v.string(),
    description: v.optional(v.string()),
    order: v.number(),
  },
  handler: async (ctx, { token, ...data }) => {
    await requireAdmin(ctx, token);
    const id = await ctx.db.insert("checklistTabs", data);
    return await ctx.db.get(id);
  },
});

export const updateTab = mutation({
  args: {
    token: v.string(),
    id: v.id("checklistTabs"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, { token, id, ...updates }) => {
    await requireAdmin(ctx, token);
    const patchData: Record<string, any> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patchData[key] = value;
    }
    await ctx.db.patch(id, patchData);
    return await ctx.db.get(id);
  },
});

export const deleteTab = mutation({
  args: { token: v.string(), id: v.id("checklistTabs") },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);

    // Cascade delete sections and items
    const sections = await ctx.db
      .query("checklistSections")
      .withIndex("by_tabId", (q) => q.eq("tabId", id))
      .collect();
    for (const section of sections) {
      const items = await ctx.db
        .query("checklistItems")
        .withIndex("by_sectionId", (q) => q.eq("sectionId", section._id))
        .collect();
      for (const item of items) {
        // Delete completions for this item
        const completions = await ctx.db
          .query("userChecklistCompletions")
          .withIndex("by_userId_and_itemId")
          .collect();
        for (const c of completions) {
          if (c.itemId === item._id) await ctx.db.delete(c._id);
        }
        await ctx.db.delete(item._id);
      }
      await ctx.db.delete(section._id);
    }

    await ctx.db.delete(id);
    return { success: true };
  },
});

export const createSection = mutation({
  args: {
    token: v.string(),
    tabId: v.id("checklistTabs"),
    name: v.string(),
    description: v.optional(v.string()),
    order: v.number(),
  },
  handler: async (ctx, { token, ...data }) => {
    await requireAdmin(ctx, token);
    const id = await ctx.db.insert("checklistSections", data);
    return await ctx.db.get(id);
  },
});

export const updateSection = mutation({
  args: {
    token: v.string(),
    id: v.id("checklistSections"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, { token, id, ...updates }) => {
    await requireAdmin(ctx, token);
    const patchData: Record<string, any> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patchData[key] = value;
    }
    await ctx.db.patch(id, patchData);
    return await ctx.db.get(id);
  },
});

export const deleteSection = mutation({
  args: { token: v.string(), id: v.id("checklistSections") },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);

    const items = await ctx.db
      .query("checklistItems")
      .withIndex("by_sectionId", (q) => q.eq("sectionId", id))
      .collect();
    for (const item of items) {
      await ctx.db.delete(item._id);
    }

    await ctx.db.delete(id);
    return { success: true };
  },
});

export const createItem = mutation({
  args: {
    token: v.string(),
    sectionId: v.id("checklistSections"),
    itemCode: v.optional(v.string()),
    content: v.string(),
    revisionNumber: v.optional(v.string()),
    date: v.optional(v.number()),
    rescinded: v.optional(v.boolean()),
    adminOnly: v.optional(v.boolean()),
    order: v.number(),
  },
  handler: async (ctx, { token, ...data }) => {
    await requireAdmin(ctx, token);
    const id = await ctx.db.insert("checklistItems", data);
    return await ctx.db.get(id);
  },
});

export const updateItem = mutation({
  args: {
    token: v.string(),
    id: v.id("checklistItems"),
    itemCode: v.optional(v.string()),
    content: v.optional(v.string()),
    revisionNumber: v.optional(v.string()),
    date: v.optional(v.number()),
    rescinded: v.optional(v.boolean()),
    adminOnly: v.optional(v.boolean()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, { token, id, ...updates }) => {
    await requireAdmin(ctx, token);
    const patchData: Record<string, any> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patchData[key] = value;
    }
    await ctx.db.patch(id, patchData);
    return await ctx.db.get(id);
  },
});

export const deleteItem = mutation({
  args: { token: v.string(), id: v.id("checklistItems") },
  handler: async (ctx, { token, id }) => {
    await requireAdmin(ctx, token);
    await ctx.db.delete(id);
    return { success: true };
  },
});

// ===== CSV Download / Upload =====

/**
 * Sanitize a CSV cell value to prevent formula injection.
 * Prefixes with an apostrophe if the cell starts with =, +, -, @, tab, CR, or LF.
 */
function sanitizeCsvCell(value: string): string {
  if (/^[=+\-@\t\r\n]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Escape a value for CSV output — wrap in quotes if it contains commas, quotes, or newlines.
 */
function escapeCsvField(value: string): string {
  const sanitized = sanitizeCsvCell(value);
  if (sanitized.includes(",") || sanitized.includes('"') || sanitized.includes("\n")) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

/**
 * Simple CSV parser that handles quoted fields.
 * Returns an array of rows, each row an array of string values.
 */
function parseCsvString(csv: string): string[][] {
  const rows: string[][] = [];
  const lines = csv.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    if (lines[i].trim() === "") {
      i++;
      continue;
    }

    const row: string[] = [];
    let line = lines[i];
    let pos = 0;

    while (pos <= line.length) {
      if (pos === line.length) {
        row.push("");
        break;
      }

      if (line[pos] === '"') {
        // Quoted field — may span multiple lines
        let value = "";
        pos++; // skip opening quote
        while (true) {
          while (pos < line.length) {
            if (line[pos] === '"') {
              if (pos + 1 < line.length && line[pos + 1] === '"') {
                value += '"';
                pos += 2;
              } else {
                pos++; // skip closing quote
                break;
              }
            } else {
              value += line[pos];
              pos++;
            }
          }
          // Check if we consumed the closing quote
          if (pos <= line.length && (pos === line.length || line[pos] === ",")) {
            break;
          }
          // Field spans to next line
          i++;
          if (i < lines.length) {
            value += "\n";
            line = lines[i];
            pos = 0;
          } else {
            break;
          }
        }
        row.push(value);
        pos++; // skip comma
      } else {
        // Unquoted field
        const nextComma = line.indexOf(",", pos);
        if (nextComma === -1) {
          row.push(line.substring(pos));
          break;
        } else {
          row.push(line.substring(pos, nextComma));
          pos = nextComma + 1;
        }
      }
    }

    rows.push(row);
    i++;
  }

  return rows;
}

export const downloadTemplate = query({
  args: {
    token: v.string(),
    checklistType: checklistType,
  },
  handler: async (ctx, { token, checklistType: type }) => {
    await requireAdmin(ctx, token);

    // Get all tabs for this checklist type
    const tabs = await ctx.db
      .query("checklistTabs")
      .withIndex("by_checklistType", (q) => q.eq("checklistType", type))
      .collect();
    tabs.sort((a, b) => a.order - b.order);

    // Build CSV rows
    const headers = [
      "Tab Name",
      "Tab Order",
      "Section Name",
      "Section Order",
      "Item Code",
      "Item Content",
      "Revision Number",
      "Item Order",
    ];

    const csvRows: string[] = [headers.map(escapeCsvField).join(",")];

    for (const tab of tabs) {
      const sections = await ctx.db
        .query("checklistSections")
        .withIndex("by_tabId", (q) => q.eq("tabId", tab._id))
        .collect();
      sections.sort((a, b) => a.order - b.order);

      for (const section of sections) {
        const items = await ctx.db
          .query("checklistItems")
          .withIndex("by_sectionId", (q) => q.eq("sectionId", section._id))
          .collect();
        items.sort((a, b) => a.order - b.order);

        for (const item of items) {
          const row = [
            tab.name,
            String(tab.order),
            section.name,
            String(section.order),
            item.itemCode || "",
            item.content,
            item.revisionNumber || "",
            String(item.order),
          ];
          csvRows.push(row.map(escapeCsvField).join(","));
        }
      }
    }

    return csvRows.join("\n");
  },
});

export const uploadCsv = mutation({
  args: {
    token: v.string(),
    checklistType: checklistType,
    csvData: v.string(),
  },
  handler: async (ctx, { token, checklistType: type, csvData }) => {
    await requireAdmin(ctx, token);

    // Parse CSV
    const rows = parseCsvString(csvData);
    if (rows.length < 2) {
      throw new ConvexError("CSV must have a header row and at least one data row");
    }

    // Validate headers
    const headerRow = rows[0].map((h) => h.trim().toLowerCase());
    const requiredColumns = [
      "tab name",
      "tab order",
      "section name",
      "section order",
      "item content",
      "item order",
    ];
    for (const col of requiredColumns) {
      if (!headerRow.includes(col)) {
        throw new ConvexError(`Missing required column: ${col}`);
      }
    }

    // Map column indices
    const colIdx = {
      tabName: headerRow.indexOf("tab name"),
      tabOrder: headerRow.indexOf("tab order"),
      sectionName: headerRow.indexOf("section name"),
      sectionOrder: headerRow.indexOf("section order"),
      itemCode: headerRow.indexOf("item code"),
      itemContent: headerRow.indexOf("item content"),
      revisionNumber: headerRow.indexOf("revision number"),
      itemOrder: headerRow.indexOf("item order"),
    };

    // Group data by tabs and sections
    const tabMap = new Map<
      string,
      {
        order: number;
        sections: Map<
          string,
          {
            order: number;
            items: Array<{
              itemCode: string;
              content: string;
              revisionNumber: string;
              order: number;
            }>;
          }
        >;
      }
    >();

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.length < headerRow.length) continue;

      const tabName = row[colIdx.tabName]?.trim();
      const tabOrder = parseInt(row[colIdx.tabOrder]?.trim() || "0", 10);
      const sectionName = row[colIdx.sectionName]?.trim();
      const sectionOrder = parseInt(row[colIdx.sectionOrder]?.trim() || "0", 10);
      const itemCode = colIdx.itemCode >= 0 ? row[colIdx.itemCode]?.trim() || "" : "";
      const itemContent = row[colIdx.itemContent]?.trim();
      const revisionNumber =
        colIdx.revisionNumber >= 0 ? row[colIdx.revisionNumber]?.trim() || "" : "";
      const itemOrder = parseInt(row[colIdx.itemOrder]?.trim() || "0", 10);

      if (!tabName || !sectionName || !itemContent) continue;

      if (!tabMap.has(tabName)) {
        tabMap.set(tabName, { order: tabOrder, sections: new Map() });
      }
      const tab = tabMap.get(tabName)!;

      if (!tab.sections.has(sectionName)) {
        tab.sections.set(sectionName, { order: sectionOrder, items: [] });
      }
      const section = tab.sections.get(sectionName)!;

      section.items.push({
        itemCode,
        content: itemContent,
        revisionNumber,
        order: itemOrder,
      });
    }

    // Delete existing tabs/sections/items for this checklist type
    const existingTabs = await ctx.db
      .query("checklistTabs")
      .withIndex("by_checklistType", (q) => q.eq("checklistType", type))
      .collect();

    for (const tab of existingTabs) {
      const sections = await ctx.db
        .query("checklistSections")
        .withIndex("by_tabId", (q) => q.eq("tabId", tab._id))
        .collect();
      for (const section of sections) {
        const items = await ctx.db
          .query("checklistItems")
          .withIndex("by_sectionId", (q) => q.eq("sectionId", section._id))
          .collect();
        for (const item of items) {
          await ctx.db.delete(item._id);
        }
        await ctx.db.delete(section._id);
      }
      await ctx.db.delete(tab._id);
    }

    // Create new tabs, sections, items
    let tabsCreated = 0;
    let sectionsCreated = 0;
    let itemsCreated = 0;

    for (const [tabName, tabData] of Array.from(tabMap.entries())) {
      const tabId = await ctx.db.insert("checklistTabs", {
        checklistType: type,
        name: tabName,
        order: tabData.order,
      });
      tabsCreated++;

      for (const [sectionName, sectionData] of Array.from(tabData.sections.entries())) {
        const sectionId = await ctx.db.insert("checklistSections", {
          tabId,
          name: sectionName,
          order: sectionData.order,
        });
        sectionsCreated++;

        for (const item of sectionData.items) {
          await ctx.db.insert("checklistItems", {
            sectionId,
            itemCode: item.itemCode || undefined,
            content: item.content,
            revisionNumber: item.revisionNumber || undefined,
            order: item.order,
          });
          itemsCreated++;
        }
      }
    }

    return { tabsCreated, sectionsCreated, itemsCreated };
  },
});

// ===== Admin stats =====

export const getAllUsersStats = query({
  args: { token: v.string(), checklistType: checklistType },
  handler: async (ctx, { token, checklistType: type }) => {
    await requireAdmin(ctx, token);

    // Get all items for this checklist type
    const tabs = await ctx.db
      .query("checklistTabs")
      .withIndex("by_checklistType", (q) => q.eq("checklistType", type))
      .collect();

    const allItemIds: string[] = [];
    for (const tab of tabs) {
      const sections = await ctx.db
        .query("checklistSections")
        .withIndex("by_tabId", (q) => q.eq("tabId", tab._id))
        .collect();
      for (const section of sections) {
        const items = await ctx.db
          .query("checklistItems")
          .withIndex("by_sectionId", (q) => q.eq("sectionId", section._id))
          .collect();
        for (const item of items) {
          if (!item.rescinded) allItemIds.push(item._id);
        }
      }
    }

    const totalItems = allItemIds.length;

    // Get all users and their completion stats
    const users = await ctx.db.query("users").take(500);
    const stats = [];

    for (const user of users) {
      const completions = await ctx.db
        .query("userChecklistCompletions")
        .withIndex("by_userId", (q) => q.eq("userId", user._id))
        .collect();

      const completedItems = completions.filter(
        (c) => c.completed && allItemIds.includes(c.itemId)
      ).length;

      stats.push({
        userId: user._id,
        fullName: user.fullName,
        email: user.email,
        totalItems,
        completedItems,
        percentage:
          totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0,
      });
    }

    return stats;
  },
});
