import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { databaseFilePath, libsqlUrl } from "../config";
import * as schema from "./schema";

mkdirSync(dirname(databaseFilePath), { recursive: true });

const client = createClient({ url: libsqlUrl });
export const db = drizzle(client, { schema });
export { schema };
