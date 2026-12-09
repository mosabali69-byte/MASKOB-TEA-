# نظام مسكوب — النشر على مشروع Firebase جديد

## المجلد
- `public/index.html` — النظام كاملاً (ملف واحد)
- `firestore.rules` — قواعد حماية قاعدة البيانات
- `firebase.json` — إعداد الاستضافة والقواعد
- `.firebaserc` — معرّف المشروع (غيّر NEW-PROJECT-ID)

## خطوات التجهيز في Firebase Console (المشروع الجديد)
1. Build → Authentication → Get started → فعّل **Email/Password**.
2. Build → Firestore Database → Create database (اختر المنطقة، مثلاً me-central2 أو eur3).
3. Build → Hosting → Get started.

## النشر من جهازك
    npm install -g firebase-tools
    firebase login
    cd maskob
    firebase use --add        # اختر المشروع الجديد
    firebase deploy

النظام يقرأ إعدادات Firebase تلقائياً من `/__/firebase/init.json` الذي توفره Firebase Hosting،
فلا حاجة لتعديل أي مفاتيح داخل index.html.

## أول تشغيل
عند فتح الرابط لأول مرة يظهر شاشة "الإعداد" لأن قاعدة البيانات فارغة؛ أول حساب يُنشأ يصبح المدير.

---

# نقل البيانات من المشروع القديم

نفّذ هذه الخطوات **قبل** أن يفتح أحد الرابط الجديد، وإلا ستظهر شاشة الإعداد الأولي ويُنشأ حساب مدير جديد.
يجب أن يتم النقل على مرحلتين: الحسابات أولاً، ثم البيانات، حتى تبقى معرّفات المستخدمين (UID) كما هي.

## 1) نقل حسابات الدخول (Authentication)
في **المشروع القديم**: Authentication → Users → زر ⋮ فوق الجدول → **Password hash parameters**.
انسخ القيم: `base64_signer_key` و`base64_salt_separator` و`rounds` و`mem_cost`.

    firebase auth:export users.json --format=json --project OLD-PROJECT-ID

    firebase auth:import users.json --project NEW-PROJECT-ID \
      --hash-algo=SCRYPT \
      --hash-key=<base64_signer_key> \
      --salt-separator=<base64_salt_separator> \
      --rounds=<rounds> \
      --mem-cost=<mem_cost>

بهذه الطريقة تبقى كلمات المرور كما هي ولا يحتاج المستخدمون إلى تغييرها.

## 2) نقل بيانات Firestore
من كل مشروع: Project settings → Service accounts → **Generate new private key**.
احفظ الملفين باسم `old-key.json` و`new-key.json` داخل مجلد `migrate`.

    cd migrate
    npm install
    node migrate.js old-key.json new-key.json

السكربت ينسخ `maskob` و`parts` و`log` و`flags` كما هي، ثم يقارن عدد المستندات في المشروعين.
ويرفض الكتابة إذا كان المشروع الجديد فيه بيانات (يمكن تجاوز ذلك بإضافة `--force`).

## 3) بعد النقل
- انشر النظام بأمر `firebase deploy`، ثم افتح الرابط الجديد وسجّل الدخول بحساب قديم للتأكد.
- **احذف ملفات المفاتيح** `old-key.json` و`new-key.json` و`users.json`، فهي تمنح صلاحيات كاملة على المشروعين.
- أبقِ المشروع القديم يعمل بضعة أيام ولا تحذفه، حتى تتأكد أن كل شيء انتقل.

---

# اللغات (العربية · English · اردو · বাংলা)

تظهر أزرار اللغات الأربع أعلى الشاشة، ويُحفظ اختيار كل مستخدم في متصفحه.
الترجمة للواجهة فقط؛ البيانات المُدخلة (أسماء الأصناف والفروع والموردين) تبقى كما أُدخلت.

- الترجمات في `i18n/translations.tsv` (الأعمدة: ar، en، ur، bn) — عدّل أي عبارة هناك.
- بعد التعديل أعد البناء ثم انشر:

      python3 i18n/build.py
      firebase deploy --only hosting
