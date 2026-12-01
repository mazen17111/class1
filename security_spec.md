# Firestore Security Specification — أبطال الصف الأول (المعلم وائل حمدي)

## 1. Data Invariants & Owner-Only Deletion Protection
1. **Zero Student PII Storage**: Classroom collections store only first/display names and learning materials — no personal student emails, phone numbers, or addresses.
2. **Classroom Continuity Without Mandatory Login for Reading & Teaching**: Opening the smartboard, running student raffles, viewing books/PowerPoints, issuing certificates, writing annotations, and playing educational games work immediately without requiring sign-in.
3. **Strict Owner-Only Deletion (`isOwnerAdmin()`)**: **Nothing can be deleted except by the verified platform owner** (`request.auth != null && request.auth.token.email == 'mazenmahrous31@gmail.com' && request.auth.token.email_verified == true`). All `allow delete` rules across `/students`, `/certificates`, `/customWords`, `/studyMaterials` (+ `/chunks` & `/annotations`), `/presentations` (+ `/slides` & `/annotations`), and `/customGames` strictly require `isOwnerAdmin()`. Deletions on `/settings` and `/whiteboards` are always forbidden (`if false`).
4. **Full Cloud Persistence for Uploaded Books, PDFs & Presentations**:
   - Uploaded PDFs and large books are stored permanently in Firestore under `/studyMaterials/{materialId}/chunks/{chunkKey}` (`0..500` base64 chunks, up to 450KB each) so they survive cache clears, time, and cross-device access.
   - Presentations (`/presentations/{presentationId}/slides/{slideKey}`) support up to 250 slides.
   - Smart Whiteboard ink (`/whiteboards/main`) persists automatically in Firestore.
5. **Strict Schema & Size Enforcement**: Every collection validates exact required and allowed keys (`keys().hasAll(...) && keys().hasOnly(...)`), strict regex path IDs (`isValidId()`), bounded string `.size()` limits, numeric bounds, and `request.time` server timestamps.
6. **Default-Deny Catch-All**: Any unlisted collection or path is strictly denied (`match /{document=**} { allow read, write: if false; }`).
