# macOS 26.7.3 automatic idle playback

The reported failure occurs after the Mac starts the screensaver by itself. The device profile sets the idle time to 600 seconds. A Settings thumbnail, a forced fullscreen start, and JavaScript progress alone do not verify this path.

## Baseline

On November 30, 2026, the built-in Retina display and Dell P2725H both started separate articles after the 600-second idle timer. Across seven samples, the displayed pixel signatures remained unchanged on both screens. All 57,600 sampled pixels from the Dell were in the same dark brightness bin. Both WebKit engines advanced from about 6 seconds to 36 seconds while the capture stayed flat. The visible window list contained display-sized surfaces owned by `loginwindow`. This agrees with the physical gray display report. A capture from a locked session can include OS masking, so a physical observation is useful when interpreting the result.

## Candidate

The legacy screensaver disables the framework gamma fade and uses an opaque AppKit backing layer per view. The renderer now waits for usable bounds before installing a WebKit view, resizes it explicitly, and reveals the page without a fade on navigation completion.

A native test on the two displays passed the opaque layer and gamma fade checks. It played distinct offline articles on both displays for 16 seconds. The old installed build failed the gamma fade check. The candidate was subsequently installed and its executable matched the built bundle. Automatic idle playback of the candidate requires a separate check after the profile timer fires.

## Hot Corner result

The Hot Corner test ran for one minute. At first the display capture contained varied pixels on both screens. It changed to the same flat output seen at idle activation. The user saw both articles appear and both displays turn gray after a few seconds. The engines advanced independently for the whole minute, so the failure is in presentation rather than article selection or animation timing.

## Native presentation candidate

For fullscreen legacy views on Tahoe, WebKit continues to lay out the offline page and generate the spider animation. An opaque AppKit layer presents live frames captured from that article view. Each display captures at most 15 frames per second and has at most one capture in flight per page. The layer holds the last frame while the next article loads.

The native harness confirmed that bitmap content on both AppKit layers changed between samples ten seconds apart. By the second sample, it had counted 131 frames on the MacBook and 130 on the Dell. The installed bundle matched the tested executable. The replacement macOS host mapped that executable. Physical visibility during a protected fullscreen session still needs a person at the display to confirm it.

## Later user report

On November 30, 2026, the user reported that the installed screensaver works
during normal use. This later report supersedes the earlier observed gray
failure for the user's current setup. It is not a new tool-side capture of the
latest effect changes. Dismissal and authentication were not independently
checked in this pass.
