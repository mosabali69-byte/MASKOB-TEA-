// نقل بيانات Firestore لنظام مسكوب من المشروع القديم إلى الجديد
// الاستخدام: node migrate.js old-key.json new-key.json [--force]
const admin = require('firebase-admin');
const fs = require('fs');

const COLLECTIONS = ['maskob', 'parts', 'log', 'flags'];
const [oldKey, newKey] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const force = process.argv.includes('--force');
if (!oldKey || !newKey) { console.error('الاستخدام: node migrate.js old-key.json new-key.json'); process.exit(1); }

const load = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const oldApp = admin.initializeApp({ credential: admin.credential.cert(load(oldKey)) }, 'old');
const newApp = admin.initializeApp({ credential: admin.credential.cert(load(newKey)) }, 'new');
const src = oldApp.firestore(), dst = newApp.firestore();

(async () => {
  console.log('من:', oldApp.options.credential.projectId, '→ إلى:', newApp.options.credential.projectId);
  if (oldApp.options.credential.projectId === newApp.options.credential.projectId) throw new Error('المشروعان متطابقان');

  // حماية: لا نكتب فوق مشروع جديد فيه بيانات إلا مع --force
  const existing = await dst.doc('maskob/acl').get();
  if (existing.exists && !force) throw new Error('المشروع الجديد فيه بيانات مسبقاً (maskob/acl). أعد التشغيل مع --force للكتابة فوقها.');

  const summary = {};
  for (const name of COLLECTIONS) {
    const snap = await src.collection(name).get();
    let batch = dst.batch(), n = 0;
    for (const d of snap.docs) {
      batch.set(dst.collection(name).doc(d.id), d.data());
      if (++n % 400 === 0) { await batch.commit(); batch = dst.batch(); }
    }
    if (n % 400) await batch.commit();
    summary[name] = n;
    console.log(`  ${name}: ${n} مستند`);
  }

  // تحقق: مطابقة العدد في الطرفين
  let ok = true;
  for (const name of COLLECTIONS) {
    const c = (await dst.collection(name).get()).size;
    if (c !== summary[name]) { ok = false; console.error(`  ✗ ${name}: القديم ${summary[name]} / الجديد ${c}`); }
  }
  console.log(ok ? '✓ تم النقل وتطابقت الأعداد' : '✗ يوجد اختلاف في الأعداد');
  process.exit(ok ? 0 : 2);
})().catch(e => { console.error('خطأ:', e.message); process.exit(1); });
