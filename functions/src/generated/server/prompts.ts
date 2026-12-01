import fs from 'node:fs';
import path from 'node:path';

const candidateDirs = [
  path.join(process.cwd(), 'shared', 'prompts'),
  path.join(process.cwd(), 'functions', 'shared', 'prompts'),
  path.join(process.cwd(), '..', 'shared', 'prompts'),
];

function readPrompt(filename: string): string {
  for (const dir of candidateDirs) {
    try {
      return fs.readFileSync(path.join(dir, filename), 'utf8').trim();
    } catch {
      // Try the next deployment layout.
    }
  }
  return '';
}

export const PROMPT_VERSION = 'lumi-v1.0';

export const PROMPTS = {
  designReview: readPrompt('design.review.v1.md'),
  analysisReview: readPrompt('analysis.review.v1.md'),
  designHint: readPrompt('design.hint.v1.md'),
  templateGenerate: readPrompt('template.generate.v1.md'),
  templateQuality: readPrompt('template.quality.v1.md'),
};
