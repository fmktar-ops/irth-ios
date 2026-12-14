"""Download TestFlight crash reports and feedback for the app into ./feedback.
Reads the App Store Connect API key from environment (set by GitHub secrets). Tester names/emails are not saved."""
import os, re, json, time, urllib.request, urllib.error, jwt

APP_ID = os.environ.get("APP_ID", "6847159312")
KID = re.findall(r"[A-Z0-9]{10}", re.sub(r"\s", "", os.environ["RAW_KID"]))[-1]
ISS = re.findall(r"[0-9a-fA-F-]{36}", re.sub(r"\s", "", os.environ["RAW_ISS"]))[0]
KEY = os.environ["RAW_P8"].replace("\r", "")
now = int(time.time())
tok = jwt.encode({"iss": ISS, "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"}, KEY, algorithm="ES256", headers={"kid": KID, "typ": "JWT"})

def get(url, raw=False):
    if url.startswith("/"): url = "https://api.appstoreconnect.apple.com" + url
    req = urllib.request.Request(url, headers={"Authorization": "Bearer " + tok})
    try:
        with urllib.request.urlopen(req) as r: b = r.read()
    except urllib.error.HTTPError as e:
        return {"error": e.code, "body": e.read().decode()[:500]}
    return b.decode("utf-8", "replace") if raw else json.loads(b)

os.makedirs("feedback", exist_ok=True)
summary = []
for kind in ("betaFeedbackCrashSubmissions", "betaFeedbackScreenshotSubmissions"):
    d = get(f"/v1/apps/{APP_ID}/{kind}?limit=50")
    if "error" in d:
        summary.append(f"{kind}: HTTP {d['error']} {d['body']}"); continue
    for item in d.get("data", []):
        a = item.get("attributes", {})
        keep = {k: a.get(k) for k in ("createdDate", "comment", "deviceModel", "osVersion", "locale", "timeZone", "architecture", "connectionType", "batteryPercentage", "appUptimeInMilliseconds", "deviceFamily", "buildBundleId")}
        summary.append(f"{kind} {item['id']}: " + json.dumps(keep, ensure_ascii=False))
        if kind == "betaFeedbackCrashSubmissions":
            log = get(f"/v1/betaFeedbackCrashSubmissions/{item['id']}/crashLog")
            text = (log.get("data", {}).get("attributes", {}) or {}).get("logText") if isinstance(log, dict) else None
            with open(f"feedback/crash-{item['id']}.txt", "w") as f:
                f.write(text or json.dumps(log, ensure_ascii=False, indent=1))
open("feedback/summary.txt", "w").write("\n".join(summary) or "No feedback yet.")
print("\n".join(summary) or "No feedback yet.")
