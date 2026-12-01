#!/usr/bin/env node
/**
 * 교사 Allowlist를 Firestore `system/teacherAllowlist` 문서에 기록한다.
 *
 * 사용:
 *   node scripts/seed-allowlist.mjs teacher2@school.kr
 *   node scripts/seed-allowlist.mjs --list
 *   node scripts/seed-allowlist.mjs --master <master-email>
 *   node scripts/seed-allowlist.mjs --master --list
 *
 * Firebase CLI로 로그인한 관리자 계정의 OAuth 토큰을 사용한다.
 * (Firestore 보안 규칙은 클라이언트 접근을 모두 막고, 이 도구는 Admin 권한으로 쓴다.)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FIREBASE_CLIENT_ID =
  '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com';
const FIREBASE_CLIENT_SECRET = 'j9iVZfS8kkCEFUPaAeJV0sAi';
const CONFIGSTORE = path.join(os.homedir(), '.config/configstore/firebase-tools.json');

function projectId() {
  const rc = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.firebaserc'), 'utf8'));
  const project = rc.projects?.default;
  if (!project) throw new Error('.firebaserc에 기본 프로젝트가 없어요.');
  return project;
}

function readConfigstore() {
  try {
    return JSON.parse(fs.readFileSync(CONFIGSTORE, 'utf8'));
  } catch {
    return null;
  }
}

async function accessToken() {
  if (process.env.GOOGLE_OAUTH_ACCESS_TOKEN) return process.env.GOOGLE_OAUTH_ACCESS_TOKEN;
  const store = readConfigstore();
  if (!store?.tokens?.refresh_token) {
    throw new Error(
      'Firebase CLI 로그인 정보를 찾지 못했어요. `firebase login` 후 다시 실행하거나 GOOGLE_OAUTH_ACCESS_TOKEN을 설정하세요.',
    );
  }
  if (store.tokens.access_token && store.tokens.expires_at) {
    const expiresAt = new Date(store.tokens.expires_at).getTime();
    if (expiresAt - 60_000 > Date.now()) return store.tokens.access_token;
  }
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: FIREBASE_CLIENT_ID,
      client_secret: FIREBASE_CLIENT_SECRET,
      refresh_token: store.tokens.refresh_token,
      grant_type: 'refresh_token',
    }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`OAuth 갱신 실패: ${JSON.stringify(body)}`);
  return body.access_token;
}

function docUrl(project, isMaster) {
  const document = isMaster ? 'masterUsers' : 'teacherAllowlist';
  return `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/system/${document}`;
}

async function readDoc(project, token, isMaster) {
  const response = await fetch(docUrl(project, isMaster), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Allowlist 읽기 실패: ${response.status} ${await response.text()}`);
  return response.json();
}

function emailsOf(doc) {
  const values = doc?.fields?.emails?.arrayValue?.values ?? [];
  return values.map((item) => item.stringValue).filter(Boolean);
}

async function main() {
  const args = process.argv.slice(2);
  const isMaster = args.includes('--master');
  const project = projectId();
  const token = await accessToken();
  const current = await readDoc(project, token, isMaster);
  const label = isMaster ? '마스터' : '교사 Allowlist';

  if (args.includes('--list') || args.length === 0 || (isMaster && args.length === 1)) {
    console.log(`프로젝트: ${project}`);
    console.log(`${label} (${emailsOf(current).length}명):`);
    for (const email of emailsOf(current)) console.log(`- ${email}`);
    if (!args.length) console.log('\n추가할 이메일을 인자로 넘겨 주세요.');
    return;
  }

  const emails = [
    ...new Set(
      args
        .filter((arg) => !arg.startsWith('--'))
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
  if (!emails.length) throw new Error('유효한 이메일이 없어요.');
  if (!emails.every((email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) {
    throw new Error(`이메일 형식을 확인해 주세요: ${emails.join(', ')}`);
  }

  const now = new Date().toISOString();
  const body = {
    fields: {
      emails: {
        arrayValue: {
          values: emails.map((email) => ({ stringValue: email })),
        },
      },
      updatedAt: { timestampValue: now },
      updatedBy: { stringValue: process.env.USER ?? 'seed-script' },
    },
  };
  const url = `${docUrl(project, isMaster)}?updateMask.fieldPaths=emails&updateMask.fieldPaths=updatedAt&updateMask.fieldPaths=updatedBy`;
  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`Allowlist 저장 실패: ${response.status} ${await response.text()}`);
  }
  const saved = await response.json();
  console.log(`프로젝트: ${project}`);
  console.log(`${label} ${emails.length}명 저장 완료:`);
  for (const email of emailsOf(saved)) console.log(`- ${email}`);
  console.log('\nFunctions가 최대 5분 안에 새 목록을 반영해요.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
