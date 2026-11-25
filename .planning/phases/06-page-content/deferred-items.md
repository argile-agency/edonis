# Deferred items (phase 06)

- **06-13: `hover:bg-accent` contrast in dark mode.** Rows and menu items that use `hover:bg-accent` show the light foreground on the orange accent (`--accent: 15 70% 55%`) in dark mode, below WCAG AA. 7e0de18 fixed only the current item of the `/learn` outline, which axe checks. The hover state is theme-wide (shadcn components and the outline rows). axe does not check hover. Possible fix: a darker `--accent` or a dark `--accent-foreground` in `.dark`.
