import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules enforces default deny and rules_version 2', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match\s*\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/);
});

test('firestore.rules enforces Dirty Dozen invariants on users, tasks, comments, and departments', () => {
  assert.match(rules, /incoming\(\)\.role\s*==\s*'employee'\s*\|\|\s*isBootstrappedCeo\(\)/);
  assert.match(rules, /isManager\(\)\s*&&\s*incoming\(\)\.department\s*==\s*currentUserDepartment\(\)/);
  assert.match(rules, /incoming\(\)\.createdAt\s*==\s*request\.time/);
  assert.match(rules, /incoming\(\)\.completedAt\s*==\s*request\.time/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.assignedBy\s*==\s*request\.auth\.uid/);
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(incoming\(\)\.assignedTo\)\)/);
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /isValidId\(taskId\)/);
  assert.match(rules, /isValidId\(commentId\)/);
  assert.match(rules, /isValidId\(deptId\)/);
  assert.match(rules, /!isCompletedStatus\(existing\(\)\.status\)/);
  assert.match(rules, /match\s+\/comments\/\{commentId\}/);
  assert.match(rules, /match\s+\/departments\/\{deptId\}/);
  assert.match(rules, /isActiveAccount\(\)/);
});

test('task deletion and audit history follow least-privilege rules', () => {
  assert.match(rules, /allow delete:\s*if isVerified\(\)\s*&& isValidId\(taskId\)\s*&& isActiveAccount\(\)\s*&& isCeo\(\);/);
  assert.match(rules, /allow delete:\s*if isVerified\(\)\s*&& isValidId\(taskId\)\s*&& isCompanyCeo\(companyId\);/);
  assert.match(rules, /allow update,\s*delete:\s*if false;/);
  assert.doesNotMatch(rules, /Action 4:\s*Self-assigned creator edit/);
});
