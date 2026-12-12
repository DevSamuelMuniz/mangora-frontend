import * as Sentry from "@sentry/nextjs";
import { buildSentryOptions } from "./lib/sentry-options";

const options = buildSentryOptions(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN);
if (options) Sentry.init(options);
