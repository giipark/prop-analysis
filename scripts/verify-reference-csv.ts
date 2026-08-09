import { assertExpectedReferenceReport, verifyReferencePair } from "../src/modules/imports/reference-verifier";

function argument(name: string): string {
  const index = process.argv.indexOf(`--${name}`);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  if (!value || value.startsWith("--")) throw new Error(`--${name} is required.`);
  return value;
}

try {
  const report = await verifyReferencePair(argument("performance"), argument("fills"));
  assertExpectedReferenceReport(report);
  console.log(JSON.stringify(report));
} catch (error) {
  const message = error instanceof Error ? error.message : "Reference verification failed.";
  console.error(message);
  process.exitCode = 1;
}
