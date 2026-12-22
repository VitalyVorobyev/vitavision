import matchRequestConfig from "@vitavision/corrmatch/schemas/match_request_config.json";

import { asSchema } from "../schemaTools";

export const schema = asSchema(matchRequestConfig);
