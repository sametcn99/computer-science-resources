# Accessibility at CSBuddy

We aim for [WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/) across the archive. You can browse by category, save resources and follow links using a keyboard, touch, a screen reader or a magnified view.

On phones, the AI agent, RSS filters, saved views, connections and backup dialogs use at most 70% of the visible screen height. Scroll inside a dialog to reach additional controls.

## Using the archive

| Task | Controls |
| --- | --- |
| Explore public analytics | Choose **Custom** and **Apply** to set dates. Focus **Inspect activity** or **Inspect coverage** and press arrow keys, Home or End to read an interval. Open **Daily figures** or **Hourly figures** for a table. The chart names partial and missing intervals. |
| Skip navigation | Press `Tab` at the start of the page and activate **Skip to resources**. |
| Control the toolbox illustration | Use **Pause keyboard animation** or **Resume keyboard animation** in the banner. Reduced motion keeps the keys still and hides the button. Narrow layouts omit the illustration and button. |
| Control the home illustration | Use the button above the computer to pause, resume or replay the sequence. Reduced motion displays the final laptop without playback controls. |
| Explore Home | Use Tab and Enter or Space to select a topic, sample feed view, delivery recipe or AI agent task. Expand **Full prompt** to review the text before copying. The selected button stays focused and the preview announces its contents. Reduced motion skips the entrance and delivery animations. |
| Browse topics | Press Enter or Space on a category’s disclosure to expand or collapse its topics. Reduced motion makes this transition instant. On mobile, choose **Open navigation** and press `Escape` to close the drawer. |
| Search a collection | Use the existing search field and press `Enter` or `↓` to focus the first match. **Search all resources** expands a scoped search. |
| Search from a detail page | Use `↑` and `↓` to select a suggestion, then `Enter` to open it. Press `Enter` without a selection for all results. `Escape` dismisses suggestions. |
| Return to a result | Use **Jump to results** on mobile. Returning from a detail opened with the keyboard restores the resource link when it is still available. |
| Undo an action | The most recent Undo action stays available until used, dismissed, superseded by another undoable action or reversed directly. Temporary notices leave it available. |
| Read notifications | Hover or focus a notification to pause its timer. The timer also pauses in a hidden tab. Use the dismiss button or press Escape while focused inside a notification. Reduced motion hides the countdown and disables entrance animation. |
| Control popular picks | Use the previous and next buttons, the left and right arrow keys within the carousel, or swipe. Hover to pause and move away to resume. Keyboard focus stops rotation. Choose **Play slideshow** to restart. Reduced motion starts the slideshow paused. |
| Browse source stacks | Use Enter or Space on a stack to reveal its cards. In any view, hover or focus the closed stack to pause its title and description. Reduced motion keeps the preview still. Use **Stack by source** to show individual cards throughout Resources and RSS. |
| Choose how to scroll | Focus **Infinite scroll** and press Space to switch modes. In Resources, **Back to filters** returns focus to the switch. Press `End` to jump to the final rows. Use search to find resources outside the currently rendered rows. Turn the switch off for numbered pages. |
| Jump to a results page | Use the numbered links or enter a number in **Go to page** and press Enter. The current page uses bold text, a highlighted border and `aria-current="page"`. An invalid entry shows the allowed range. |
| Read and save | **List view** uses one column. Follow a resource title for the summary and alternatives. **Visit website** opens a new tab. The bookmark button exposes its pressed state. |
| Check who added a resource | On a resource page, follow the username and issue number beside **Added by** to open the original GitHub suggestion. Editorial credits are plain text. |
| Read publisher text | On a resource page, focus **Source preview** when present. Press Enter or Space to expand or close it. This native control works with JavaScript disabled. |
| Read recent posts | On a card with recent posts, follow **View RSS posts from** and the resource name to open the filtered reader. On a resource page, navigate by heading to **Latest from** or **Posts from similar resources** when available. Follow a headline or choose **View in RSS** for the publishers in that section. The initial links work without JavaScript. |
| Filter bookmarks | In **All resources**, toggle **Saved** with Space. Choose **Import & export** to download a copy or use **Choose JSON file** to preview a backup. Escape closes the dialog and returns focus to its trigger. |
| Filter the RSS feed | Tab to **Filters**. Use Space to toggle source checkboxes or category and date buttons, then choose **Apply filters**. **Feed views** opens the shortcuts and saved combinations. Escape closes each panel and returns focus to its trigger. |
| Find an RSS publisher | In **Filters → Sources**, type a name or domain in **Search sources**. Activate an index letter to jump to a matching group. Toggle the publisher checkbox, then choose **Apply filters**. |
| Navigate a guide | Follow **On this page** links to section headings. Tab to a scrollable table and use the arrow keys to reach columns outside the visible area. |
| Inspect a diagram | Focus the diagram and press `+` or `-` to zoom, use the arrow keys to pan and press `0` to fit. The toolbar also offers **Zoom in**, **Zoom out** and **Fit diagram**. |
| Set up a ranked connection | In **Connections → Filters**, Tab to **Article selection** and use the arrow keys to choose a Most Read period. Tab to **Top articles** to set the limit. The sample match count is announced as a status update. |
| Open and save RSS posts | In grid and list views, **Details** is at the top right. The bottom row contains Save, Share and the read toggle. In compact view, **Details** follows these controls on the right. At 440px and below, the arrow alone opens details. Its accessible name includes the full post title. |
| Read an RSS publication date | Hover over the short date or Tab to it to see the full date and time in UTC. |
| Change the RSS layout | Open **Display**. Use arrow keys and Space to select a layout. Escape returns focus to Display. |
| Mark matching posts | Choose **Mark all as read** in Unread or under **More feed actions**. Review the count and confirm or cancel. **Undo** restores the earlier read state. |
| Read later RSS pages | **Back to filters** focuses **Filters**. In **Display**, press Space on **Infinite scroll** to enable automatic batches near the end of the list. **Load more** is also available for keyboard activation. |
| Share with an agent | Focus **Agents** in the header and press Enter to open the guide. Choose **Copy prompt** under **Prompts and working plans**. If the clipboard is unavailable, copy the text from the fallback field. |

## Developer tools

Use the keyboard to expand tool controls, focus a JSON value in the source or reorder PDF files with the arrow buttons. The first input remains available for direct edits. Keyboard users can press `Ctrl+Enter` or `⌘+Enter` to run a tool. Test narrow widths, focus order, error messages, source selections and result announcements after changing a tool. Preserve the text output alongside charts and previews.

## Reading tools

- In Profile → Queue, use Move up and Move down to reorder items. Opening an article keeps it in the queue. Done and Remove offer Undo.
- Open an **Also published by** disclosure to reach each matching article and its controls. Grouping and source stacking are mutually exclusive.
- **Publisher activity** includes a list of the same 30 dates as the calendar. Date buttons announce the UTC date, retained count and partial day. Counts are visible without color. **Back to calendar** returns focus to the selected date.
- Start renders the clock after hydration and updates it once per visible minute. Counters open the corresponding lists. A plus sign marks partial counts. The page leaves the keyboard closed on load.

### Personal start page

Use `Ctrl+K` or `⌘K` for search and commands. Open **Customize Start** with the sliders button. Move widgets and shortcuts with the labeled up and down buttons or drag them. Each move announces the position. Escape closes the drawer. Smaller screens have labeled collapse controls. Quizzes use radio groups and an announced explanation. Topic diagrams include text alternatives and native controls. The weekly chart prints each value. Check keyboard order, focus restoration, increased zoom, reduced motion, empty data and the mobile keyboard with the [Start verification procedure](docs/maintenance.md#verify-and-roll-back-start).

## Check an interface change

1. Use only the keyboard to reach search, open a topic, filter results, open a detail page and return. Check that focus stays visible and follows the task.
2. Try a narrow viewport and browser zoom. Check long summaries, navigation, the agent guide, the RSS Ask AI dialog and search suggestions for clipping or horizontal scrolling.
3. Check the carousel with reduced motion enabled. Verify result counts, copy feedback and bookmark states with assistive technology when available.

## Supported environments and limitations

We target current Chromium, Firefox and Safari browsers on desktop and mobile. Local checks have covered keyboard navigation, narrow viewports, emulated touch and automated accessibility tests in Chromium. We have not verified every browser and screen reader pairing or completed a full WCAG audit.

Interactive search, copying, saved resources and view preferences require JavaScript. Saving resources also requires browser storage. External learning platforms have their own accessibility support.

## Report a barrier

[Report an accessibility problem](https://github.com/sametcn99/computer-science-resources/issues/new?template=accessibility.yml). Tell us which page you were using, what you tried to do and what got in the way. Browser and assistive technology details are optional. A text description is enough.

GitHub issues are public. Omit sensitive information. If you cannot use the issue form, [email the maintainer](mailto:sametcn99@gmail.com?subject=CSBuddy%20accessibility).

## My profile

Use **Pause desk animation** in the upper-right corner of the profile banner to stop the illustration. **Resume desk animation** continues from the same frame. When your device requests reduced motion, the illustration stays still and the control is hidden.

Open Profile from the sidebar or the mobile navigation drawer. Use the Profile sections links to switch between the overview, favorites, saved posts, followed publishers and collections. Follow and bookmark controls announce their pressed state. Settings includes labeled layout and scrolling controls. Review the import summary before confirming a restore. Import status changes are announced. The preview focuses **Cancel**. The **Organize** dialog supports keyboard selection, named collection creation and note editing. Escape closes the dialog. Use the labeled up and down buttons to reorder items without dragging.

Use Ctrl or Command + K or the **Advanced search and commands** button to open the current search scope. Choose Library for private searches. In All, type a tool name and use Down then Enter to open a suggestion. Enter in the search field submits the broader query. Choose Tools to filter locally and press Enter to open the first matching tool. Use Up and Down to move through matches. Type `>` for actions. Enter runs the selected command and Escape returns focus. Alt + J previews a random unread article. Change or disable it in Settings. Outside text fields and dialogs, Alt + Down and Alt + Up focus adjacent mounted results. With a result focused, use Alt + S to toggle the bookmark, Alt + O to organize it and Alt + M to toggle an RSS read mark. With the on-screen keyboard open, the command palette follows the visible viewport. Scroll below the search field to reach filters, results and actions. The corresponding buttons remain available when a browser or operating system reserves a key combination.
