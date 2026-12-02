# Firestore Security Specification — أبطال الصف الأول (المعلم وائل حمدي)

## 1. Data Invariants & Cross-Device Persistence
1. **Zero Student PII Storage**: Classroom collections store only first/display names and learning materials — no personal student emails, phone numbers, or addresses.
2. **Immediate Cross-Device Classroom Access**: Opening the smartboard, running student raffles, viewing uploaded books/PDFs/PowerPoints across any device, customizing games and challenges, issuing certificates, and writing annotations work seamlessly across devices without login walls.
3. **Manual-Only User Deletion & No Expiration**: No document, uploaded book/file chunk, presentation slide, or customized game/challenge is ever automatically expired or overwritten. Items can be modified or deleted exclusively when the platform user manually triggers an edit or delete action in the platform UI. Deletions on `/settings` and `/whiteboards` are always forbidden (`if false`).
4. **Full Cloud Persistence for Uploaded Books, PDFs & Presentations**:
   - Uploaded PDFs and large books are stored permanently in Firestore under `/studyMaterials/{materialId}/chunks/{chunkKey}` (`0..500` base64 chunks, up to 450KB each) so they survive cache clears, time, and cross-device access.
   - Presentations (`/presentations/{presentationId}/slides/{slideKey}`) support up to 250 slides.
   - Smart Whiteboard ink (`/whiteboards/main`) persists automatically in Firestore.
   - Customizable classroom games (`/customGames/{gameId}`) persist teacher-configured rounds, images, and `traditionalConfig` across all devices until the teacher manually changes them.
5. **Strict Schema & Size Enforcement**: Every collection validates exact required and allowed keys (`keys().hasAll(...) && keys().hasOnly(...)`), strict regex path IDs (`isValidId()`), bounded string `.size()` limits, numeric bounds, and `request.time` server timestamps.
6. **Default-Deny Catch-All**: Any unlisted collection or path is strictly denied (`match /{document=**} { allow read, write: if false; }`).
