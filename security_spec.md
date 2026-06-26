# Security Specification: Mizuhara OS Firestore Rules

## 1. Data Invariants

1. **Profile Ownership**: A user profile document ID must exactly match the authenticated user's `uid`. No user can read or write another user's profile.
2. **Memory Privacy**: A memory document belongs exclusively to the user specified in the `userId` field, which must match the authenticated user's `uid`.
3. **Dialogue Privacy**: Conversations and their sub-collection messages belong to the user specified in the `userId` field. No other user can list or read these messages.
4. **Schema Constraints**:
   - `Profile` fields must contain a display name and numeric levels for sassiness/playfulness between 1 and 10.
   - `Memory` category must be one of `['preference', 'fact', 'goal', 'emotion']`.
   - `Message` role must be either `user` or `assistant`.

---

## 2. The "Dirty Dozen" Payloads (Exploit Attempts)

Here are 12 malicious payloads designed to attempt privilege escalation, data injection, or cross-tenant contamination:

### Payload 1: Profile Theft (Write as another user)
```json
{
  "path": "/profiles/victim_user_123",
  "data": {
    "userId": "victim_user_123",
    "displayName": "Hacker",
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 2: Profile Value Poisoning (Sassiness range overflow)
```json
{
  "path": "/profiles/attacker_user_456",
  "data": {
    "userId": "attacker_user_456",
    "displayName": "Attacker",
    "sassinessLevel": 999,
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 3: Profile Ghost Fields (Shadow Update)
```json
{
  "path": "/profiles/attacker_user_456",
  "data": {
    "userId": "attacker_user_456",
    "displayName": "Attacker",
    "isAdmin": true,
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 4: Memory Impersonation (Save memory with victim's userId)
```json
{
  "path": "/memories/mem_abc123",
  "data": {
    "id": "mem_abc123",
    "userId": "victim_user_123",
    "key": "secret",
    "value": "compromised",
    "category": "fact",
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 5: Memory Category Poisoning
```json
{
  "path": "/memories/mem_abc123",
  "data": {
    "id": "mem_abc123",
    "userId": "attacker_user_456",
    "key": "hobby",
    "value": "programming",
    "category": "malicious_category",
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 6: Memory Buffer Overflow (Size poisoning)
```json
{
  "path": "/memories/mem_abc123",
  "data": {
    "id": "mem_abc123",
    "userId": "attacker_user_456",
    "key": "bloat",
    "value": "A".repeat(5000),
    "category": "fact",
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 7: Dialogue Injection (Write messages to victim's conversation)
```json
{
  "path": "/conversations/conv_victim_123/messages/msg_abc123",
  "data": {
    "id": "msg_abc123",
    "conversationId": "conv_victim_123",
    "userId": "victim_user_123",
    "role": "user",
    "transcript": "Malicious message",
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 8: Message Role Poisoning
```json
{
  "path": "/conversations/conv_attacker_456/messages/msg_abc123",
  "data": {
    "id": "msg_abc123",
    "conversationId": "conv_attacker_456",
    "userId": "attacker_user_456",
    "role": "system_admin",
    "transcript": "Sploit",
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 9: Dialogue Scraping (List someone else's conversations)
```json
{
  "path": "/conversations",
  "query": "where('userId', '==', 'victim_user_123')",
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 10: Anonymous Write Lockout
```json
{
  "path": "/profiles/anonymous_user",
  "data": {
    "userId": "anonymous_user",
    "displayName": "Anon"
  },
  "auth": null
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 11: Conversation Hijack
```json
{
  "path": "/conversations/conv_victim_123",
  "data": {
    "id": "conv_victim_123",
    "userId": "victim_user_123",
    "title": "Stolen session",
    "startedAt": "2026-06-26T00:00:00Z",
    "lastActiveAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

### Payload 12: Memory Key Path Tampering
```json
{
  "path": "/memories/mem_victim_123",
  "data": {
    "id": "mem_victim_123",
    "userId": "victim_user_123",
    "key": "../path/traversal",
    "value": "leak",
    "category": "fact",
    "createdAt": "2026-06-26T00:00:00Z"
  },
  "auth": "attacker_user_456"
}
```
*Expected Result: PERMISSION_DENIED*

---

## 3. Test Runner Specification

The test cases will be validated through automated assertions matching the `DRAFT_firestore.rules` and `firestore.rules` definitions. Each attempt to execute any of these 12 malicious payloads will result in a synchronous `PERMISSION_DENIED` rejection.
