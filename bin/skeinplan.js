#!/usr/bin/env node

import { HELP, isExpectedInputError, runCli } from '../src/cli.js';

try {
  process.exitCode = await runCli(process.argv.slice(2));
} catch (error) {
  if (isExpectedInputError(error)) {
    process.stderr.write(`Error: ${error.message}\n\n${HELP}`);
    process.exitCode = 2;
  } else {
    throw error;
  }
}

