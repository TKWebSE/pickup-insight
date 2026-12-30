"""Interact with the installed trial on a fresh CI emulator only."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET


def adb(*args):
    return subprocess.check_output(["adb", *args], timeout=30)


def find(label, shot):
    for _ in range(12):
        time.sleep(1)
        try:
            result = adb("shell", "uiautomator", "dump", "/sdcard/pickupinsight.xml")
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            continue
        if b"dumped" not in result:
            continue
        xml = adb("exec-out", "cat", "/sdcard/pickupinsight.xml")
        with open(shot, "wb") as output:
            output.write(adb("exec-out", "screencap", "-p"))
        if not xml.startswith(b"<?xml"):
            continue
        root = ET.fromstring(xml)
        print("UI", [n.get("text", "")[:24] for n in root.iter("node") if n.get("text")][:24])
        # The stock launcher can stall during first boot on a busy CI host.
        # Only dismiss the two stock launcher dialogs, never an app ANR.
        if any(n.get("text") in ("Pixel Launcher isn't responding", "Quickstep isn't responding") for n in root.iter("node")):
            dismiss = next(n for n in root.iter("node") if n.get("text") == "Close app")
            tap(list(map(int, re.findall(r"\d+", dismiss.get("bounds")))))
            continue
        for node in root.iter("node"):
            if node.get("package") != "io.github.tkwebse.pickupinsight.trial":
                continue
            if (label == "first-input" and node.get("class") == "android.widget.EditText"
                    or label in (node.get("text", ""), node.get("content-desc", ""))):
                bounds = list(map(int, re.findall(r"\d+", node.get("bounds"))))
                if bounds[2] > bounds[0] and 40 < (bounds[1]+bounds[3])//2 < 1410:
                    return bounds
    raise RuntimeError("Expected pickupinsight control not visible: " + label)


def tap(bounds):
    x, y, right, bottom = bounds
    adb("shell", "input", "tap", str((x+right)//2), str((y+bottom)//2))


time.sleep(14)
find("架空データ専用の試作", "home.png")
tap(find("人物", "home.png"))
find("架空の人物プロフィール", "people.png")
tap(find("first-input", "people.png"))
adb("shell", "input", "text", "Demo77")
time.sleep(1)
if "mInputShown=true" in adb("shell", "dumpsys", "input_method").decode():
    adb("shell", "input", "keyevent", "4")
tap(find("人物を追加", "input.png"))
time.sleep(6)
find("Demo77", "added.png")
tap(find("会話", "added.png"))
find("話題のタイムライン", "topics.png")
tap(find("分析", "topics.png"))
find("850 円", "overview.png")
