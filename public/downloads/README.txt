MUTAWAZIN KEYBOARD LAYOUT

Mutawazin was designed in 2020 by Abd al-Rahman Latif (orchard0 on GitHub):
https://github.com/orchard0/Mutawazin-Arabic-keyboard

These files add it to your computer as an extra keyboard, so you can type with
it in any program. Your other keyboards stay as they are.


WINDOWS 10 AND 11: mutawazin.klc

The designer has a ready-made installer from 2020, in which a few symbols are
on other keys. Download Windows.zip and run the setup.exe inside:
https://github.com/orchard0/Mutawazin-Arabic-keyboard/releases

For the symbols as they are meant to be, use mutawazin.klc. A free Microsoft
tool turns it into an installer. It cannot make one for a PC with an ARM
processor, such as a Snapdragon.

1. The tool needs .NET Framework 3.5. Search the Start menu for "Windows
   Features", open it, tick ".NET Framework 3.5 (includes .NET 2.0 and 3.0)"
   and choose OK.
   On Windows 11 version 26H1 or later, install it from here instead:
   https://go.microsoft.com/fwlink/?LinkID=2337635
2. Download Microsoft Keyboard Layout Creator 1.4:
   https://www.microsoft.com/en-us/download/details.aspx?id=102134
   Run the download. It unpacks a folder called MSKLC. Run setup.exe in it.
3. Open Microsoft Keyboard Layout Creator, choose File > Load Source File and
   open mutawazin.klc.
4. Choose Project > Build DLL and Setup Package. If it reports warnings, carry
   on: they do no harm. Choose Yes when it offers to open the folder it made,
   and run setup.exe there.
5. Press Windows key + Space and choose Mutawazin.
   If it is not in the list, sign out and in again. If it is still missing,
   open Settings > Time & language > Language & region (called Language on
   Windows 10), add Arabic (Saudi Arabia) if you do not have it, then open its
   options and add the Mutawazin keyboard.


MAC: mutawazin-mac.zip

1. Open the zip to get Mutawazin.bundle. Safari may have done this for you.
2. In Finder choose Go > Go to Folder and enter ~/Library. Put
   Mutawazin.bundle in the folder called Keyboard Layouts. Make that folder if
   it is not there.
3. Log out and in again.
4. On macOS 13 or later, open System Settings > Keyboard and choose Edit next
   to Input Sources. On macOS 12 or earlier, open System Preferences >
   Keyboard > Input Sources.
5. Choose +, then Arabic (or Others), then Mutawazin, then Add.
6. Switch keyboards from the input menu in the menu bar.

mutawazin.keylayout is the same layout as a single file, for layout editors.
macOS 26 and later may not offer it on its own.


LINUX: mutawazin.xkb

You do not need an administrator password.

1. Open a terminal in the folder that holds mutawazin.xkb and run:

mkdir -p ~/.config/xkb/symbols
cp mutawazin.xkb ~/.config/xkb/symbols/mutawazin

2. Run this. It prints wayland or x11:

echo $XDG_SESSION_TYPE

If it printed wayland (needs GNOME 40 or later, or KDE Plasma 6.1 or later):

3. Run this to list the layout in your settings. If you already have a file
   called ~/.config/xkb/rules/evdev.xml, add the <layout> part to it by hand
   instead.

mkdir -p ~/.config/xkb/rules
cat > ~/.config/xkb/rules/evdev.xml <<'END'
<xkbConfigRegistry version="1.1">
  <layoutList>
    <layout>
      <configItem>
        <name>mutawazin</name>
        <shortDescription>ar</shortDescription>
        <description>Arabic (Mutawazin)</description>
        <languageList><iso639Id>ara</iso639Id></languageList>
      </configItem>
    </layout>
  </layoutList>
</xkbConfigRegistry>
END

4. Log out and in again, then add Arabic (Mutawazin):
   GNOME: Settings > Keyboard > Input Sources > Add Input Source
   KDE: System Settings > Keyboard > Layouts > Add

If it printed x11:

3. Run this, with your usual layout in place of us:

setxkbmap -I$HOME/.config/xkb -layout us,mutawazin -option grp:alt_shift_toggle -print | xkbcomp -w 0 -I$HOME/.config/xkb - $DISPLAY

   Alt + Shift now switches between the two layouts. This lasts until you log
   out, so run it again the next time you log in.


LICENSE AND CHANGES

The layout is shared under the GNU General Public License, version 3, and so
are these files. The full text is in GPL-3.0.txt.

They were made in December 2026. The keys follow the designer's picture of the
layout. The percent sign and the letters on AltGr follow the designer's Linux
file. The Western digits 0 to 9 were added, on AltGr, and the invisible
direction marks and joiners were left out.
