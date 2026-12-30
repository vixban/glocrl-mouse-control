# GLOCRL Mouse Control

[Open the interactive website](https://vixban.github.io/glocrl-mouse-control/) · [Download the Windows app](downloads/GLOCRL%20Mouse%20Control.exe)

A Windows control panel for the matte black Glorious Model O Classic Wireless. It uses a local copy of [gdpi 0.6.2](https://github.com/jerkin-it/Inglorious/releases/tag/v0.6.2) without starting CORE. It works with the wireless receiver and supports the wired ID for this model.

If Glorious CORE does not apply your changes or you prefer a cleaner interface, GLOCRL offers direct controls for DPI, debounce time, profiles, lighting and more. Lower debounce can register rapid drag clicks for right-click block placement while bridging in Minecraft. Higher debounce may reduce unwanted double-clicks. Right-click also opens chests and uses items. This is an independent project, not affiliated with or endorsed by Glorious.

## Use the app

Open **GLOCRL Mouse Control.exe** on a Windows x64 PC with .NET Framework 4.8 and the Microsoft Edge WebView2 Runtime. The bundled interface, fonts and 3D model work locally. The app keeps its existing WebView2 data, command-line helper, loader and license notices in the XYLO Mouse compatibility folder under Local AppData. No installer or startup task is required.

- Select **Profile 1**, **2** or **3** to switch the mouse. Changing the selection changes the active hardware profile.
- Choose a DPI stage using the numbers under Sensitivity. Edit the large number directly and press Enter, or adjust by 50 with the step buttons. **Edit stages** sets one to four values and selects the active stage. The range is 100 to 19,000 DPI.
- Debounce is per profile, from 0 to 16 ms. Very low values can register extra clicks. Raise the value if you want fewer accidental double-clicks.
- Polling, lift-off, sleep and lighting apply across profiles. Changes apply as you select them or release a slider. The stage list has its own **Apply stages** button.
- Breathing, Solid and Matrix accept a custom color. Click the color circle or enter a six-digit hex value. The model previews brightness, speed and the nine available lighting choices.
- Drag to rotate, scroll to zoom and double-click to reset. With the preview focused, use the arrows, +, − and Home. Press Esc to leave expanded view. The pause button affects only the animation on screen.
- Press F5 after changing the mouse outside the app. If it sleeps, move it over the app window or refresh. Click the command at the bottom to view results, firmware details and licenses.

The 3D mesh is an original approximation based on [Glorious product views](https://www.gloriousgaming.com/products/model-o-classic-wireless-mouse). RGB patterns and timing are visual estimates. The app shows the settings reported by gdpi. On this mouse, lighting, polling and lift-off come from the values gdpi remembers in the Inglorious folder under Roaming AppData. CORE and hardware shortcuts can change values independently. The command log lives only for the current window. The app exposes the supported settings and omits raw HID packets, motion sync and button remapping.

## Rebuild

Extract the source archive to a writable folder. From that folder in PowerShell, use Node.js 24 and the Windows .NET Framework compiler.

```powershell
npm.cmd ci --prefix work\app --no-audit --no-fund
node.exe work\app\build.mjs
```

The result is `work\build\GLOCRL Mouse Control.exe`. The build packages the web page and runtime dependencies as compressed resources. The executable runs gdpi as a separate process. Its native command allowlist is in `Mouse.cs`. The CLI parser and builders are in `device.mjs`. The sculpted shell and RGB effects are in `model.js`, with camera and interaction code in `preview.js`.

## Read-only checks

```powershell
node.exe work\app\build.mjs --check
New-Item -ItemType Directory -Force -Path work\qa
Start-Process -FilePath (Resolve-Path 'work\build\Check.exe').Path -WorkingDirectory (Resolve-Path 'work\qa').Path -WindowStyle Hidden -Wait
Get-Content work\qa\checks.txt
```

The check build permits only the real `status` command. It records the actual connected or offline state before simulating edits against a separate test fixture. The native checks cover command validation and changes to the hardware DPI stage between reads. The UI exercises profiles, stage edits, sensor, debounce, lighting, sleep and the offline state. It also captures multiple views in `work\qa`.

## Included third-party components

- The unmodified Windows x64 gdpi binary comes from Inglorious v0.6.2, commit `95c59c7b414ff45075924eeff58e98e6977ef935`. Its SHA-256 is `0b8c20d6fb43d4a3c546b5a4b58b0b0e7d27b4ec50253aab93d8e2c5fd40b970`. The corresponding source, Cargo lockfile, build scripts and AGPL-3.0 license are in `work\inglorious`. To compile the helper separately in that directory, use `cargo build --locked --release --bin gdpi` with the Windows Rust toolchain. The wrapper checks the release binary hash before packaging.
- Microsoft WebView2 SDK 1.0.3405.78 redistributable components and notices are in `work\lib\webview`. The x64 loader is signed by Microsoft.
- Three.js, Delaunator, robust-predicates, Inter and IBM Plex Mono are pinned by the npm lockfile. Third-party notices are included in this archive and available through **Licenses** in the app.


## 3D Studio update

The **3D Studio** button opens the detailed mouse model with Lighting, Controls, Hotkeys, Profiles and View tabs. DPI, debounce, polling, lift-off, profiles, sleep and lighting use the same verified native gdpi bridge as the main app. The offline browser preview and editable model sources are in studio-source; work/app/studio.html is the compiled page bundled into the executable. Button macros are not implemented because this gdpi release has no verified macro write for the Classic Wireless.


The Studio's **Float** switch gently bobs the 3D mouse above its shadow and enables inertial rotation when a drag is released. With Float off, there is no continued spin. This is a visual preview setting and does not send a hardware command.

The project is independent and is not affiliated with or endorsed by Glorious. The product name identifies compatibility. The public web viewer needs a local device bridge running on each visitor's computer to change hardware; see `studio-source/README.md`.

## Public website

The GitHub Pages site serves `docs/index.html`. Anyone can explore the 3D model without installing anything. Browser hardware controls require the trusted `gdpi.exe` helper and a local Node.js bridge on each visitor's own Windows PC. The desktop app in `downloads/` controls the mouse directly without a website bridge. A remote website cannot change another computer's mouse on its own.

To use browser controls, install Node.js, clone this repository, then run these commands in PowerShell from the repository folder:

```powershell
$env:GDPI_PATH = (Resolve-Path '.\work\gdpi.exe').Path
$env:PREVIEW_ORIGIN = 'https://vixban.github.io'
node .\studio-source\device-bridge.mjs
```

The bridge binds only to `127.0.0.1` and accepts only the configured origin. Your browser may ask for loopback network permission. Keep this helper running while using the website; close it afterward.

