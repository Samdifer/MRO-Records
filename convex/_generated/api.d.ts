/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as _helpers from "../_helpers.js";
import type * as admin from "../admin.js";
import type * as adminMutations from "../adminMutations.js";
import type * as adminQueries from "../adminQueries.js";
import type * as airframeExperience from "../airframeExperience.js";
import type * as auth from "../auth.js";
import type * as authHelpers from "../authHelpers.js";
import type * as authMutations from "../authMutations.js";
import type * as authQueries from "../authQueries.js";
import type * as avionicsExperience from "../avionicsExperience.js";
import type * as checklists from "../checklists.js";
import type * as cronHandlers from "../cronHandlers.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as dataMigration from "../dataMigration.js";
import type * as dataMigrationMutations from "../dataMigrationMutations.js";
import type * as email from "../email.js";
import type * as employment from "../employment.js";
import type * as forms from "../forms.js";
import type * as pdfExport from "../pdfExport.js";
import type * as pdfQueries from "../pdfQueries.js";
import type * as powerplantExperience from "../powerplantExperience.js";
import type * as processing from "../processing.js";
import type * as processingMutations from "../processingMutations.js";
import type * as processingQueries from "../processingQueries.js";
import type * as team from "../team.js";
import type * as uploads from "../uploads.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  _helpers: typeof _helpers;
  admin: typeof admin;
  adminMutations: typeof adminMutations;
  adminQueries: typeof adminQueries;
  airframeExperience: typeof airframeExperience;
  auth: typeof auth;
  authHelpers: typeof authHelpers;
  authMutations: typeof authMutations;
  authQueries: typeof authQueries;
  avionicsExperience: typeof avionicsExperience;
  checklists: typeof checklists;
  cronHandlers: typeof cronHandlers;
  crons: typeof crons;
  dashboard: typeof dashboard;
  dataMigration: typeof dataMigration;
  dataMigrationMutations: typeof dataMigrationMutations;
  email: typeof email;
  employment: typeof employment;
  forms: typeof forms;
  pdfExport: typeof pdfExport;
  pdfQueries: typeof pdfQueries;
  powerplantExperience: typeof powerplantExperience;
  processing: typeof processing;
  processingMutations: typeof processingMutations;
  processingQueries: typeof processingQueries;
  team: typeof team;
  uploads: typeof uploads;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
