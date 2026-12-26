"""Prepare (and, only when asked, submit) an App Store version through the App Store Connect API.

MODE=prepare : create the version if missing, attach the build, write "What's New" per language,
               then print a summary. Submits nothing.
MODE=submit  : check everything again, then send the version to App Review.
Stops without changing anything else when the build lacks an export-compliance answer.
Env: RAW_P8, RAW_KID, RAW_ISS (secrets), VERSION, BUILD, MODE, NOTES_AR, NOTES_EN, APP_ID.
"""
import os, re, json, time, sys, urllib.request, urllib.error, jwt

APP_ID = os.environ.get("APP_ID", "6847159312")
VERSION = os.environ["VERSION"].strip()
BUILD = os.environ["BUILD"].strip()
MODE = os.environ.get("MODE", "prepare").strip()
NOTES = {"ar": os.environ.get("NOTES_AR", "").strip(), "en": os.environ.get("NOTES_EN", "").strip()}
KID = re.findall(r"[A-Z0-9]{10}", re.sub(r"\s", "", os.environ["RAW_KID"]))[-1]
ISS = re.findall(r"[0-9a-fA-F-]{36}", re.sub(r"\s", "", os.environ["RAW_ISS"]))[0]
KEY = os.environ["RAW_P8"].replace("\r", "")
now = int(time.time())
TOK = jwt.encode({"iss": ISS, "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"}, KEY,
                 algorithm="ES256", headers={"kid": KID, "typ": "JWT"})
BASE = "https://api.appstoreconnect.apple.com"
out = []


def say(s):
    print(s); out.append(s)


def call(method, path, body=None):
    req = urllib.request.Request(BASE + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + TOK, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            b = r.read()
            return json.loads(b) if b else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode()[:1500]
        say(f"HTTP {e.code} on {method} {path}: {msg}")
        finish(1)


def finish(code):
    open("asc-summary.txt", "w").write("\n".join(out) + "\n")
    sys.exit(code)


# 0. Status only (read-only): list the versions and the latest builds.
if MODE == "status":
    v = call("GET", f"/v1/apps/{APP_ID}/appStoreVersions?filter[platform]=IOS&limit=5")
    for x in v.get("data", []):
        a = x["attributes"]; say(f"Version {a['versionString']}: {a.get('appStoreState')} created {a.get('createdDate','')[:10]}")
    bl = call("GET", f"/v1/builds?filter[app]={APP_ID}&sort=-uploadedDate&limit=5&include=preReleaseVersion")
    pv = {i["id"]: i["attributes"]["version"] for i in bl.get("included", [])}
    for x in bl.get("data", []):
        a = x["attributes"]; r = x["relationships"]["preReleaseVersion"]["data"]
        say(f"Build {a['version']} ({pv.get(r['id'] if r else '', '?')}): {a.get('processingState')} uploaded {a.get('uploadedDate','')[:16]}")
    finish(0)

# 1. The build
b = call("GET", f"/v1/builds?filter[app]={APP_ID}&filter[version]={BUILD}&filter[preReleaseVersion.version]={VERSION}&limit=5")
if not b.get("data"):
    say(f"STOP: build {BUILD} of version {VERSION} not found."); finish(1)
build = b["data"][0]; ba = build["attributes"]
say(f"Build {BUILD}: processing={ba.get('processingState')} expired={ba.get('expired')} usesNonExemptEncryption={ba.get('usesNonExemptEncryption')}")
if ba.get("processingState") != "VALID":
    say("STOP: the build is not ready (processing not VALID)."); finish(1)
if ba.get("usesNonExemptEncryption") is None:
    say("STOP: the build has no export-compliance (encryption) answer. Nothing was changed."); finish(2)

# 2. The version
v = call("GET", f"/v1/apps/{APP_ID}/appStoreVersions?filter[platform]=IOS&limit=10")
mine = [x for x in v.get("data", []) if x["attributes"]["versionString"] == VERSION]
others_open = [x for x in v.get("data", []) if x["attributes"]["versionString"] != VERSION
               and x["attributes"].get("appStoreState") in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED")]
if mine:
    ver = mine[0]; say(f"Version {VERSION} exists: state={ver['attributes'].get('appStoreState')}")
else:
    if others_open:
        say(f"STOP: another version is open for editing: {others_open[0]['attributes']['versionString']}"); finish(1)
    if MODE != "prepare":
        say("STOP: version does not exist; run prepare first."); finish(1)
    ver = call("POST", "/v1/appStoreVersions", {"data": {"type": "appStoreVersions",
          "attributes": {"platform": "IOS", "versionString": VERSION},
          "relationships": {"app": {"data": {"type": "apps", "id": APP_ID}}}}})["data"]
    say(f"Created version {VERSION}: state={ver['attributes'].get('appStoreState')}")
VID = ver["id"]

if MODE == "prepare":
    # 3. Attach the build
    call("PATCH", f"/v1/appStoreVersions/{VID}/relationships/build", {"data": {"type": "builds", "id": build["id"]}})
    # 4. What's New per language
    locs = call("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations?limit=50").get("data", [])
    for loc in locs:
        code = loc["attributes"]["locale"]; text = NOTES.get(code.split("-")[0].lower())
        if text:
            call("PATCH", f"/v1/appStoreVersionLocalizations/{loc['id']}", {"data": {"type": "appStoreVersionLocalizations",
                 "id": loc["id"], "attributes": {"whatsNew": text}}})
        else:
            say(f"Locale {code}: no text given, left as is.")

# 5. Summary (read back from Apple)
attached = call("GET", f"/v1/appStoreVersions/{VID}/build").get("data") or {}
say(f"Version {VERSION} build attached: {(attached.get('attributes') or {}).get('version')}")
for loc in call("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations?limit=50").get("data", []):
    say(f"--- What's New [{loc['attributes']['locale']}]:\n{loc['attributes'].get('whatsNew')}")

if MODE == "submit":
    if (attached.get("attributes") or {}).get("version") != BUILD:
        say("STOP: the attached build is not the expected one."); finish(1)
    rs = call("POST", "/v1/reviewSubmissions", {"data": {"type": "reviewSubmissions", "attributes": {"platform": "IOS"},
             "relationships": {"app": {"data": {"type": "apps", "id": APP_ID}}}}})["data"]
    call("POST", "/v1/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems",
         "relationships": {"reviewSubmission": {"data": {"type": "reviewSubmissions", "id": rs["id"]}},
                           "appStoreVersion": {"data": {"type": "appStoreVersions", "id": VID}}}}})
    done = call("PATCH", f"/v1/reviewSubmissions/{rs['id']}", {"data": {"type": "reviewSubmissions", "id": rs["id"],
                "attributes": {"submitted": True}}})["data"]
    say(f"SUBMITTED for review: submission state={done['attributes'].get('state')}")
finish(0)
