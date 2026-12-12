import * as Sentry from "@sentry/nextjs";
import { buildSentryOptions } from "./lib/sentry-options";

const options = buildSentryOptions(process.env.NEXT_PUBLIC_SENTRY_DSN);
if (options) Sentry.init(options);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
