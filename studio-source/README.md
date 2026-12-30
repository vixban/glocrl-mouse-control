# GLOCRL Mouse Control • Model O Classic Wireless

Open [Model-O-Preview.html](dist/Model-O-Preview.html) in a browser with WebGL 2. The HTML includes the [GLB](dist/Model-O-Classic.glb), scripts and fonts and works offline. Lighting and layers preview on screen; **Export GLB** saves the assembled model with the three named light materials.

The right panel has **Lighting**, **Controls**, **Hotkeys**, **Profiles**, and **View** tabs. Lighting offers all nine supported mouse effects: Glorious, Wave, Rainbow, Heartbeat, Digital, Breathing, Matrix, Solid, and Off. Color appears only for Breathing, Matrix, and Solid; speed appears for animated effects; brightness appears for every effect except Off. The 3D LEDs illustrate the selected effect. Controls can change the active DPI stage's value, debounce time, polling rate, and lift-off distance. Profiles can activate one of three onboard profiles, select a DPI stage, and set sleep time. Changes are sent only when you press **Apply** or **Activate**. The status is refreshed after each command; gdpi may report saved values for lighting, polling and lift-off. In GLOCRL Mouse Control, open **3D Studio** to use its built-in native bridge.

For the standalone browser preview, run `python -m http.server 8714 -d dist` and set `GDPI_PATH` to your trusted `gdpi.exe` location before running `node device-bridge.mjs` in a separate terminal. Open `http://127.0.0.1:8714/Model-O-Preview.html`. The local bridge accepts only that browser origin and this mouse model. A hosted site also requires the local bridge on each visitor's computer and `PREVIEW_ORIGIN` set to that site's exact HTTPS origin. The bridge listens only on loopback. Browser local network permission rules can still block the request. Opening the HTML directly from a file shows the 3D preview, but its hardware controls are unavailable.

Button macros are not implemented. The included gdpi helper has no button macro command for this model; the viewer does not send unverified HID writes. [Glorious CORE](https://www.gloriousgaming.com/pages/model-o-classic-product-guide) supports macros on this mouse.

Use **View → Appearance** to switch among Light, Matte black and Plain black. The viewer remembers the choice in the browser. The subtitle shows only “Wireless.” The GLB retains its matte black material so the exported mouse keeps its physical finish.

Drag to orbit and scroll or pinch to zoom. With **Float** on, releasing a drag leaves a little inertial rotation, also called momentum or damping. With Float off, the model stops at the dragged angle. Use **Base** to inspect the flat blank area above the sensor. **View → Layers → Separation** lifts the panels and exposes the light guides. The reset arrow beside Layers reassembles the mouse. Select the dimensions at the bottom to compare the top and side at the same scale. The model supports keyboard rotation with the arrow keys, zoom with plus and minus, and reset with Home.

Use the **Float** switch in the View tab to gently hover the 3D mouse above a softened shadow. Turning it off eases the model back to the desk. The preference is remembered in the browser, and starts off when reduced motion is enabled.

GLOCRL Mouse Control is an independent project, not affiliated with or endorsed by Glorious. The product name identifies the compatible mouse; the public UI uses its own brand instead of the Glorious logo.

Open the [left](dist/Model-O-Preview.html#left), [right](dist/Model-O-Preview.html#right) or [rear](dist/Model-O-Preview.html#rear) view for a direct comparison with the photos. The side views use a long lens so the base stays level. The rear view looks down by 7.5° to show the curved edge and vents.

The animated 3D lighting stops when reduced motion is enabled on your device. Its hardware speed setting remains available. The LED spill on the inside walls of the outer vents fades as the shell is lifted.

GLOCRL offers another way to apply mouse settings when Glorious CORE does not apply changes or its interface does not suit you. Lower debounce can help register fast drag clicks for right-click block placement while bridging in Minecraft. Higher debounce may reduce unwanted double-clicks. Right-click also places blocks, opens chests, and uses items. This is a preference and use case, not a claim that CORE fails for every user.

## Size and reference

The model follows the [Glorious Model O Classic Wireless](https://www.gloriousgaming.com/products/model-o-classic-wireless-mouse) and [Classic controls](https://www.gloriousgaming.com/pages/model-o-classic-product-guide). [EloShapes](https://www.eloshapes.com/mouse/compare?p=glorious-model-o-vs.-glorious-model-o-classic) and [MouseShape](https://mouseshape.com/mice/glorious-model-o-classic) both give 128 × 66 × 38 mm. The exported geometry matches those nominal dimensions including the feet. Individual production tolerances are unknown.

| Feature | Dimension in this model | Basis |
| --- | --- | --- |
| Length × width × height | 128 × 66 × 38 mm | Published nominal dimensions |
| Grip width | About 59 mm | Scaled from overhead views |
| Full hexagon, point to point | About 4.5 mm | Fitted to the visible pattern |
| Same-column centre spacing | About 5.05 mm | Fitted in plan view |
| Wheel rim width | About 8.6 mm | Scaled from the front and top |
| Wheel diameter including tread | About 23.1 mm | Estimated from the visible arc and wheel opening |
| Exposed light strip | About 1.5 mm | Estimated from side views |
| DPI button | About 3.1 × 10.6 mm | Estimated before tilting to match the shell |
| Thumb button lengths | About 15.1 and 16.4 mm | Projected along the body |

The recording supplied the top outline at 0:00 and 0:47, left controls at 0:06, tread at 0:08, rear pattern at 0:32, underside at 0:42, port at 0:51 and side profiles at 0:54 and 1:00. The side and rear photographs guided the exposed wheel height, rail curve, flared lower shell and final rows of vents. The charging cable is excluded. The shell curvature, small features and seams are visual estimates. The RGB animation, internal supports, switches and circuit board are illustrative. This is a visual asset for a control app. The regulatory label is omitted throughout. No source frames, personal markings or video are embedded.

## App integration

The GLB uses metres, +Y up, −Z toward the nose, X across the mouse. The underside rests at Y = 0. The root is `ModelOClassic`. Each part has a separate transform.

| Part | Nodes or materials |
| --- | --- |
| Left and right buttons | `ClickLeft`, `ClickRight` with hinges near the rear of each button |
| Wheel and DPI | `ScrollWheel` with a local X rotation axis, `DPI` |
| Thumb buttons | `Forward`, `Back` |
| Shell layers | `Palm`, `Chassis`, `Interior`, `Sole` |
| RGB materials | `LED_Left`, `LED_Right`, `LED_Wheel` |

Apply the app's LED state to all meshes sharing each material name. The dynamic color wave, spill lighting and separation controls live in [viewer.js](viewer.js). The source geometry is in [model.mjs](model.mjs). To rebuild with Node 24, run `npm ci`, then `node model.mjs`, then `node build.mjs` in this folder. The model generator checks the bounding dimensions and validates the GLB. No reference footage is required to rebuild.
