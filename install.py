import os
import launch

if not launch.is_installed("send2trash") and not (os.environ.get("HF_HUB_OFFLINE") or os.environ.get("PIP_NO_INDEX")):
    launch.run_pip("install Send2Trash", "Send2Trash requirement for image browser")
