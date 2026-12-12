# إرث – نسخة الآيفون (irth-ios)

هذا المجلد خاص بتطبيق الآيفون فقط. **موقع إرث وتطبيق قوقل بلاي ما يتأثرون فيه أبد:** البناء يقرأ ملفات الموقع من مستودع UAE-Protocol بس، وما يكتب فيه شي.

## وش داخل المستودع
| المسار | الوظيفة |
|---|---|
| `ios/` | مشروع Xcode لتطبيق الآيفون والويدجت |
| `ios/App/IrthWidget/` | ويدجت «عبارة اليوم» للشاشة الرئيسية |
| `src/ios-bridge.js` | كود صغير يشتغل داخل الآيفون بس: الإشعارات، وتحميل الأفلام من الموقع |
| `scripts/prepare-www.mjs` | ينسخ الموقع داخل التطبيق ويضيف كود الآيفون للنسخة فقط |
| `scripts/add-widget.py` | يضيف الويدجت لمشروع Xcode |
| `.github/workflows/ios-build.yml` | يبني التطبيق على ماك سحابي ويصوّره في المحاكي (بدون حساب أبل) |
| `.github/workflows/ios-release.yml` | يرفع التطبيق لأبل (TestFlight)، يشتغل بعد التسجيل في برنامج المطورين |
| `store/` | نصوص صفحة المتجر وصور الشاشات |

## المرحلة 1: الحين، قبل الدفع
1. أنشئ مستودع جديد في GitHub باسم **irth-ios** (عام Public، عشان دقائق البناء على الماك تكون مجانية).
2. ارفع كل محتويات هذا المجلد للمستودع.
3. افتح تبويب **Actions**، وبيشتغل «iOS build (simulator)» بروحه.
4. إذا طلع ✓ أخضر: التطبيق انبنى والويدجت داخله. افتح التشغيل ونزّل **ios-simulator-results** لتشوف صورة التطبيق شغّال في محاكي الآيفون.

## المرحلة 2: بعد ما تجهز وتدفع
1. سجّل في برنامج مطوري أبل: https://developer.apple.com/programs/enroll/
2. في App Store Connect: **Apps ← +** ← New App، واختر Bundle ID ‏`com.irth.heritage` (إذا ما طلع، سجله أول من Certificates, Identifiers & Profiles، ومعه `com.irth.heritage.IrthWidget`).
3. أنشئ مفتاح API: App Store Connect ← Users and Access ← Integrations ← App Store Connect API ← Generate. الصلاحية: App Manager. نزّل ملف ‎.p8 (ينزل مرة وحدة بس).
4. في مستودع irth-ios: Settings ← Secrets and variables ← Actions، وأضف:
   - `APPLE_TEAM_ID`: رقم الفريق من صفحة حسابك في developer.apple.com
   - `ASC_KEY_ID`: رقم المفتاح
   - `ASC_ISSUER_ID`: رقم الـ Issuer
   - `ASC_KEY_P8`: افتح ملف ‎.p8 بالمفكرة وانسخ كل النص
5. Actions ← **iOS release (TestFlight)** ← Run workflow، واكتب رقم البناء 1.
6. بعد ربع ساعة تقريبًا يظهر البناء في TestFlight. نزّل تطبيق TestFlight على جوالك وجرّب.
7. عبّي صفحة المتجر من `store/APP_STORE.md`، وارفع الصور من `store/screenshots`، وأرسل للمراجعة.

> لا ترسل لي ملف ‎.p8 ولا أي رقم سري في المحادثة. مكانهم فقط في Secrets داخل GitHub.

## تحديث المحتوى لاحقًا
أي تحديث ترفعه لموقع إرث يوصل للأندرويد على طول. للآيفون: شغّل «iOS release» من جديد برقم بناء أكبر (2، 3…)، ويرفع نسخة جديدة فيها آخر محتوى الموقع.
