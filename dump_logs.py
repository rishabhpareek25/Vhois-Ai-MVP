import subprocess
result = subprocess.run(["journalctl", "-u", "vhois-demo-backend", "-n", "100", "--no-pager"], capture_output=True, text=True)
print(result.stdout)
print(result.stderr)
