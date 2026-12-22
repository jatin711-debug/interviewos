import { CLOUD_AI_GUIDES } from "./cloud-and-ai";
import { NETWORKING_GUIDES } from "./networking";
import { OS_GUIDES } from "./operating-systems";
import { RUNTIME_GUIDES } from "./runtimes";
import type { CSModule } from "./types";

export type { CSCategory, CSModule } from "./types";

// Suggested study order.
export const CS_GUIDES: CSModule[] = [...OS_GUIDES, ...NETWORKING_GUIDES, ...RUNTIME_GUIDES, ...CLOUD_AI_GUIDES];
