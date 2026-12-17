#!/usr/bin/env python3
"""Adds the «عبارة اليوم» widget extension and the privacy manifest to ios/App/App.xcodeproj.
Safe to run again: it does nothing if the widget target is already there.
Also: iPhone only, and the version from app-version.txt (one place to change it)."""
import re, sys, pathlib

P = pathlib.Path(__file__).resolve().parent.parent / "ios/App/App.xcodeproj/project.pbxproj"
s = P.read_text()
VERSION = (pathlib.Path(__file__).resolve().parent.parent / "app-version.txt").read_text().strip()
assert re.fullmatch(r"\d+\.\d+(\.\d+)?", VERSION), VERSION

def settings(target_key_list):
    pass

# App target: iPhone only and version numbers (every App build configuration)
s = s.replace("TARGETED_DEVICE_FAMILY = \"1,2\";", "TARGETED_DEVICE_FAMILY = 1;")
s = re.sub(r"MARKETING_VERSION = [^;]+;", "MARKETING_VERSION = " + VERSION + ";", s)

if "IrthWidget" in s:
    P.write_text(s); print("widget already present; settings refreshed"); sys.exit(0)

U = {k: "1A7E" + format(i, "020X") for i, k in enumerate([
    "SWIFT", "JSON", "PLIST", "APPEX", "PRIV", "BF_SWIFT", "BF_JSON", "BF_APPEX", "BF_PRIV", "GROUP",
    "SRC", "RES", "FW", "EMBED", "TARGET", "PROXY", "DEP", "DEBUG", "RELEASE", "CFGLIST"], start=1)}

ROOT = re.search(r"rootObject = (\w+)", s).group(1)
MAIN = re.search(r"mainGroup = (\w+);", s).group(1)
PRODUCTS = re.search(r"productRefGroup = (\w+)", s).group(1)
APPGROUP = re.search(r"(\w+) /\* App \*/ = \{\s*isa = PBXGroup;", s).group(1)
APPTARGET = re.search(r"(\w+) /\* App \*/ = \{\s*isa = PBXNativeTarget;", s).group(1)
app_target_block = re.search(APPTARGET + r" /\* App \*/ = \{\s*isa = PBXNativeTarget;.*?\n\t\t\};", s, re.S).group(0)
APPRES = re.search(r"(\w+) /\* Resources \*/", app_target_block).group(1)

def add_to_section(sec, text):
    global s
    end = "/* End %s section */" % sec
    if end in s:
        s = s.replace(end, text + end)
    else:
        # new section right before the XCBuildConfiguration section (sections are alphabetical)
        anchor = "/* Begin PBXFrameworksBuildPhase section */" if sec < "PBXFrameworksBuildPhase" else "/* Begin XCBuildConfiguration section */"
        if sec == "PBXTargetDependency":
            anchor = "/* Begin PBXVariantGroup section */" if "/* Begin PBXVariantGroup section */" in s else "/* Begin XCBuildConfiguration section */"
        s = s.replace(anchor, "/* Begin %s section */\n%s/* End %s section */\n\n%s" % (sec, text, sec, anchor))

def add_child(block_key, comment, child_key, child_comment, field="children"):
    global s
    pat = re.compile(re.escape(block_key) + r"( /\* " + re.escape(comment) + r" \*/)? = \{.*?" + field + r" = \(\n", re.S)
    m = pat.search(s)
    if not m: raise SystemExit("cannot find %s %s" % (block_key, field))
    s = s[:m.end()] + "\t\t\t\t%s /* %s */,\n" % (child_key, child_comment) + s[m.end():]

add_to_section("PBXBuildFile",
    f"\t\t{U['BF_SWIFT']} /* IrthWidget.swift in Sources */ = {{isa = PBXBuildFile; fileRef = {U['SWIFT']} /* IrthWidget.swift */; }};\n"
    f"\t\t{U['BF_JSON']} /* phrases.json in Resources */ = {{isa = PBXBuildFile; fileRef = {U['JSON']} /* phrases.json */; }};\n"
    f"\t\t{U['BF_APPEX']} /* IrthWidget.appex in Embed Foundation Extensions */ = {{isa = PBXBuildFile; fileRef = {U['APPEX']} /* IrthWidget.appex */; settings = {{ATTRIBUTES = (RemoveHeadersOnCopy, ); }}; }};\n"
    f"\t\t{U['BF_PRIV']} /* PrivacyInfo.xcprivacy in Resources */ = {{isa = PBXBuildFile; fileRef = {U['PRIV']} /* PrivacyInfo.xcprivacy */; }};\n")

add_to_section("PBXContainerItemProxy",
    f"\t\t{U['PROXY']} /* PBXContainerItemProxy */ = {{\n\t\t\tisa = PBXContainerItemProxy;\n\t\t\tcontainerPortal = {ROOT} /* Project object */;\n\t\t\tproxyType = 1;\n\t\t\tremoteGlobalIDString = {U['TARGET']};\n\t\t\tremoteInfo = IrthWidget;\n\t\t}};\n")

add_to_section("PBXCopyFilesBuildPhase",
    f"\t\t{U['EMBED']} /* Embed Foundation Extensions */ = {{\n\t\t\tisa = PBXCopyFilesBuildPhase;\n\t\t\tbuildActionMask = 2147483647;\n\t\t\tdstPath = \"\";\n\t\t\tdstSubfolderSpec = 13;\n\t\t\tfiles = (\n\t\t\t\t{U['BF_APPEX']} /* IrthWidget.appex in Embed Foundation Extensions */,\n\t\t\t);\n\t\t\tname = \"Embed Foundation Extensions\";\n\t\t\trunOnlyForDeploymentPostprocessing = 0;\n\t\t}};\n")

add_to_section("PBXFileReference",
    f"\t\t{U['SWIFT']} /* IrthWidget.swift */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = IrthWidget.swift; sourceTree = \"<group>\"; }};\n"
    f"\t\t{U['JSON']} /* phrases.json */ = {{isa = PBXFileReference; lastKnownFileType = text.json; path = phrases.json; sourceTree = \"<group>\"; }};\n"
    f"\t\t{U['PLIST']} /* Info.plist */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = \"<group>\"; }};\n"
    f"\t\t{U['APPEX']} /* IrthWidget.appex */ = {{isa = PBXFileReference; explicitFileType = \"wrapper.app-extension\"; includeInIndex = 0; path = IrthWidget.appex; sourceTree = BUILT_PRODUCTS_DIR; }};\n"
    f"\t\t{U['PRIV']} /* PrivacyInfo.xcprivacy */ = {{isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = \"<group>\"; }};\n")

add_to_section("PBXFrameworksBuildPhase",
    f"\t\t{U['FW']} /* Frameworks */ = {{\n\t\t\tisa = PBXFrameworksBuildPhase;\n\t\t\tbuildActionMask = 2147483647;\n\t\t\tfiles = (\n\t\t\t);\n\t\t\trunOnlyForDeploymentPostprocessing = 0;\n\t\t}};\n")

add_to_section("PBXGroup",
    f"\t\t{U['GROUP']} /* IrthWidget */ = {{\n\t\t\tisa = PBXGroup;\n\t\t\tchildren = (\n\t\t\t\t{U['SWIFT']} /* IrthWidget.swift */,\n\t\t\t\t{U['JSON']} /* phrases.json */,\n\t\t\t\t{U['PLIST']} /* Info.plist */,\n\t\t\t);\n\t\t\tpath = IrthWidget;\n\t\t\tsourceTree = \"<group>\";\n\t\t}};\n")
add_child(MAIN, None, U["GROUP"], "IrthWidget") if False else None
# main group has no comment after its key
m = re.search(re.escape(MAIN) + r" = \{\s*isa = PBXGroup;\s*children = \(\n", s)
s = s[:m.end()] + "\t\t\t\t%s /* IrthWidget */,\n" % U["GROUP"] + s[m.end():]
add_child(PRODUCTS, "Products", U["APPEX"], "IrthWidget.appex")
add_child(APPGROUP, "App", U["PRIV"], "PrivacyInfo.xcprivacy")

add_to_section("PBXNativeTarget",
    f"\t\t{U['TARGET']} /* IrthWidget */ = {{\n\t\t\tisa = PBXNativeTarget;\n\t\t\tbuildConfigurationList = {U['CFGLIST']} /* Build configuration list for PBXNativeTarget \"IrthWidget\" */;\n\t\t\tbuildPhases = (\n\t\t\t\t{U['SRC']} /* Sources */,\n\t\t\t\t{U['FW']} /* Frameworks */,\n\t\t\t\t{U['RES']} /* Resources */,\n\t\t\t);\n\t\t\tbuildRules = (\n\t\t\t);\n\t\t\tdependencies = (\n\t\t\t);\n\t\t\tname = IrthWidget;\n\t\t\tproductName = IrthWidget;\n\t\t\tproductReference = {U['APPEX']} /* IrthWidget.appex */;\n\t\t\tproductType = \"com.apple.product-type.app-extension\";\n\t\t}};\n")

# App target: embed the widget and depend on it
s = s.replace(app_target_block, app_target_block)  # unchanged reference
blk = re.search(re.escape(APPTARGET) + r" /\* App \*/ = \{\s*isa = PBXNativeTarget;.*?\n\t\t\};", s, re.S)
b = blk.group(0)
b2 = b.replace("\t\t\t\t%s /* Resources */,\n" % APPRES, "\t\t\t\t%s /* Resources */,\n\t\t\t\t%s /* Embed Foundation Extensions */,\n" % (APPRES, U["EMBED"]))
b2 = b2.replace("dependencies = (\n", "dependencies = (\n\t\t\t\t%s /* PBXTargetDependency */,\n" % U["DEP"], 1)
s = s.replace(b, b2)

# App resources: privacy manifest
m = re.search(re.escape(APPRES) + r" /\* Resources \*/ = \{\s*isa = PBXResourcesBuildPhase;\s*buildActionMask = \d+;\s*files = \(\n", s)
s = s[:m.end()] + "\t\t\t\t%s /* PrivacyInfo.xcprivacy in Resources */,\n" % U["BF_PRIV"] + s[m.end():]

# Project: add target
m = re.search(r"targets = \(\n", s)
s = s[:m.end()] + s[m.end():].replace(");", "\t\t\t\t%s /* IrthWidget */,\n\t\t\t);" % U["TARGET"], 1)

add_to_section("PBXResourcesBuildPhase",
    f"\t\t{U['RES']} /* Resources */ = {{\n\t\t\tisa = PBXResourcesBuildPhase;\n\t\t\tbuildActionMask = 2147483647;\n\t\t\tfiles = (\n\t\t\t\t{U['BF_JSON']} /* phrases.json in Resources */,\n\t\t\t);\n\t\t\trunOnlyForDeploymentPostprocessing = 0;\n\t\t}};\n")
add_to_section("PBXSourcesBuildPhase",
    f"\t\t{U['SRC']} /* Sources */ = {{\n\t\t\tisa = PBXSourcesBuildPhase;\n\t\t\tbuildActionMask = 2147483647;\n\t\t\tfiles = (\n\t\t\t\t{U['BF_SWIFT']} /* IrthWidget.swift in Sources */,\n\t\t\t);\n\t\t\trunOnlyForDeploymentPostprocessing = 0;\n\t\t}};\n")
add_to_section("PBXTargetDependency",
    f"\t\t{U['DEP']} /* PBXTargetDependency */ = {{\n\t\t\tisa = PBXTargetDependency;\n\t\t\ttarget = {U['TARGET']} /* IrthWidget */;\n\t\t\ttargetProxy = {U['PROXY']} /* PBXContainerItemProxy */;\n\t\t}};\n")

def cfg(key, name):
    return (f"\t\t{key} /* {name} */ = {{\n\t\t\tisa = XCBuildConfiguration;\n\t\t\tbuildSettings = {{\n"
            "\t\t\t\tAPPLICATION_EXTENSION_API_ONLY = YES;\n"
            "\t\t\t\tCODE_SIGN_STYLE = Automatic;\n"
            "\t\t\t\tCURRENT_PROJECT_VERSION = 1;\n"
            "\t\t\t\tGENERATE_INFOPLIST_FILE = NO;\n"
            "\t\t\t\tINFOPLIST_FILE = IrthWidget/Info.plist;\n"
            "\t\t\t\tIPHONEOS_DEPLOYMENT_TARGET = 16.0;\n"
            "\t\t\t\tLD_RUNPATH_SEARCH_PATHS = (\n\t\t\t\t\t\"$(inherited)\",\n\t\t\t\t\t\"@executable_path/Frameworks\",\n\t\t\t\t\t\"@executable_path/../../Frameworks\",\n\t\t\t\t);\n"
            "\t\t\t\tMARKETING_VERSION = " + VERSION + ";\n"
            "\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = ae.irth.heritage.IrthWidget;\n"
            "\t\t\t\tPRODUCT_NAME = \"$(TARGET_NAME)\";\n"
            "\t\t\t\tSDKROOT = iphoneos;\n"
            "\t\t\t\tSKIP_INSTALL = YES;\n"
            "\t\t\t\tSWIFT_EMIT_LOC_STRINGS = YES;\n"
            "\t\t\t\tSWIFT_VERSION = 5.0;\n"
            "\t\t\t\tTARGETED_DEVICE_FAMILY = 1;\n"
            + ("\t\t\t\tSWIFT_OPTIMIZATION_LEVEL = \"-Onone\";\n" if name == "Debug" else "\t\t\t\tSWIFT_COMPILATION_MODE = wholemodule;\n\t\t\t\tVALIDATE_PRODUCT = YES;\n")
            + f"\t\t\t}};\n\t\t\tname = {name};\n\t\t}};\n")
add_to_section("XCBuildConfiguration", cfg(U["DEBUG"], "Debug") + cfg(U["RELEASE"], "Release"))
add_to_section("XCConfigurationList",
    f"\t\t{U['CFGLIST']} /* Build configuration list for PBXNativeTarget \"IrthWidget\" */ = {{\n\t\t\tisa = XCConfigurationList;\n\t\t\tbuildConfigurations = (\n\t\t\t\t{U['DEBUG']} /* Debug */,\n\t\t\t\t{U['RELEASE']} /* Release */,\n\t\t\t);\n\t\t\tdefaultConfigurationIsVisible = 0;\n\t\t\tdefaultConfigurationName = Release;\n\t\t}};\n")

P.write_text(s)
print("widget target added")
