# In-game screens: what real tools show (research notes, 6 Dec 2026)

We borrowed the information design of real tools for Signal Room's in-game computer screens, not their branding. Every product name, logo and colour in the game is fictional. The company is "Merbau" and the console has no brand.

## Mail client and reporting

- **External sender banner.** Outlook's First Contact Safety Tip puts a banner at the top of a message: "You don't often get email from [address]". University IT guides describe it as protection against impersonation and tell staff to click the sender's name to check the details before replying ([Cornell IT](https://it.cornell.edu/news/new-phishing-protection-outlook-first-contact-safety-tips), [Virginia Tech](https://news.vt.edu/notices/2025/03/it-ccs-anti-spoofing-email-feature.html), [Edinburgh](https://information-services.ed.ac.uk/computing/first-contact-safety-tips)).
  *Applied:* the lure shows a "This sender is outside Merbau" banner. Its button is the existing "Show full address" action (`VIEW_SENDER`), so the player still has to reveal the address themselves.
- **Report button.** The phishing-report button sits in the message toolbar. It asks "are you sure?", forwards the message to the security team, then shows a thank-you message ([Pitt](https://services.pitt.edu/TDClient/33/Portal/KB/ArticleDet?ID=2331), [CSU Chico](https://support.csuchico.edu/TDClient/1984/Portal/KB/ArticleDet?ID=113581), [vendor datasheet](https://www.knowbe4.com/hubfs/Free-Phish-Alert-Button-Datasheet_EN-US.pdf)).
  *Applied:* a "Report to IT" command sits in the reading-pane toolbar. The report form becomes a short confirmation step that names the message and the sender. A "Reported" folder lists what you sent.
- **Layout.** Three panes: folder rail, message list (sender, subject, one-line preview, time), and a reading pane with From, To and date.

## Security console

- **Incident queue.** Microsoft Defender's queue lists incidents with severity (high, medium, low or informational), status (new, in progress, resolved) and an assigned owner. Columns can be customised ([Microsoft Learn: incident queue](https://learn.microsoft.com/en-us/defender-xdr/incident-queue), [list incidents API](https://learn.microsoft.com/en-US/defender-xdr/api-list-incidents)).
  *Applied:* stage 1 is now a queue table (ID, severity, title, status, assigned to, time). Stage 2 opens with an incident header and an event timeline.
- **Sign-in logs.** By default the Entra sign-in log shows date, user, application, status and Conditional Access result. Interactive sign-ins add a location column. Records can take up to two hours to appear ([Microsoft Learn: sign-in log details](https://learn.microsoft.com/en-ca/entra/identity/monitoring-health/concept-sign-in-log-activity-details), [training module](https://learn.microsoft.com/en-us/training/modules/monitor-maintain-azure-active-directory/2-analyze-investigate-sign-logs-to-troubleshoot-access-issues)).
  *Applied:* raw log lines stay monospace. Each tab has a plain-language subtitle. The game already models delayed ingestion with its "still being ingested" cards.

## Endpoint

- **Process tree.** EDR tools show a top-down parent-to-child tree. Each node carries the image path, the command line and the user ([Sophos lineage](https://docs.sophos.com/fusion/customer/help/en-us/ManageYourProducts/XDRSecOps/Events/ProcessEventLineage/), [Carbon Black process tree](https://docs.vmware.com/en/VMware-Carbon-Black-EDR/7.8.0/vmw-cb-edr-ug/GUID-41DE8843-8F24-4086-A18F-DD5E73E4A7E1.html), [Taegis lineage](https://docs.taegis.secureworks.com/detections/lineage_process_tree/)).
  *Applied:* the endpoint screen builds its tree only from the lines of the endpoint record the player has read. It adds nothing that is not in the evidence, and it says in words whether the file was blocked or ran.

## Simplicity rule

On every screen, exactly one action is styled primary and marked "Next step": the one the current tutorial step asks for. Real decisions stay neutral, such as whether to isolate a port or which account action to take, so the game does not give the answer away. Technical terms get a one-line plain-English subtitle, for example "EDR: the security software on each PC".
