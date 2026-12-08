using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace RadioDialHotkeyHelper
{
    internal static class Program
    {
        private const int WH_KEYBOARD_LL = 13;
        private const int WM_KEYDOWN = 0x0100;
        private const int WM_KEYUP = 0x0101;
        private const int WM_SYSKEYDOWN = 0x0104;
        private const int WM_SYSKEYUP = 0x0105;

        private const int VK_CONTROL = 0x11;
        private const int VK_LCONTROL = 0xA2;
        private const int VK_RCONTROL = 0xA3;
        private const int VK_MENU = 0x12;
        private const int VK_LMENU = 0xA4;
        private const int VK_RMENU = 0xA5;
        private const int VK_SHIFT = 0x10;
        private const int VK_LSHIFT = 0xA0;
        private const int VK_RSHIFT = 0xA1;
        private const int VK_LWIN = 0x5B;
        private const int VK_RWIN = 0x5C;

        private const int VK_LEFT = 0x25;
        private const int VK_UP = 0x26;
        private const int VK_RIGHT = 0x27;
        private const int VK_DOWN = 0x28;
        private const int VK_SPACE = 0x20;
        private const int VK_RETURN = 0x0D;
        private const int VK_ESCAPE = 0x1B;
        private const int VK_F = 0x46;
        private const int VK_D = 0x44;
        private const int VK_W = 0x57;
        private const int VK_OEM_3 = 0xC0; // `
        private const int VK_OEM_4 = 0xDB; // [
        private const int VK_OEM_6 = 0xDD; // ]

        private const uint KEYEVENTF_KEYUP = 0x0002;
        private const byte VK_MENU_MASK = 0xE8; // Unassigned VK used to suppress Alt menu bar focus

        private delegate IntPtr LowLevelKeyboardProc(int nCode, IntPtr wParam, IntPtr lParam);

        [StructLayout(LayoutKind.Sequential)]
        private struct KBDLLHOOKSTRUCT
        {
            public uint vkCode;
            public uint scanCode;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelKeyboardProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool UnhookWindowsHookEx(IntPtr hhk);

        [DllImport("user32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern IntPtr GetModuleHandle(string lpModuleName);

        [DllImport("user32.dll")]
        private static extern short GetAsyncKeyState(int vKey);

        [DllImport("user32.dll")]
        private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

        private static IntPtr _hookId = IntPtr.Zero;
        private static LowLevelKeyboardProc _proc = HookCallback;
        private static readonly object _sync = new object();

        private static volatile bool _enabled = true;
        private static volatile bool _reqAlt = true;
        private static volatile bool _reqCtrl = false;
        private static volatile bool _reqShift = false;
        private static volatile bool _reqWin = false;
        private static volatile int _reqVk = 0x51; // Q
        private static volatile bool _toggleMode = false;
        private static volatile bool _holdActive = false;
        private static volatile bool _overlayLockedOpen = false;

        private static void Emit(string json)
        {
            lock (_sync)
            {
                Console.WriteLine(json);
                Console.Out.Flush();
            }
        }

        private static void EmitType(string type)
        {
            Emit("{\"type\":\"" + type + "\"}");
        }

        private static void EmitNav(string action)
        {
            Emit("{\"type\":\"nav\",\"action\":\"" + action + "\"}");
        }

        private static bool IsDown(int vk)
        {
            return (GetAsyncKeyState(vk) & 0x8000) != 0;
        }

        private static bool IsAltKey(int vk)
        {
            return vk == VK_MENU || vk == VK_LMENU || vk == VK_RMENU;
        }

        private static bool IsCtrlKey(int vk)
        {
            return vk == VK_CONTROL || vk == VK_LCONTROL || vk == VK_RCONTROL;
        }

        private static bool IsShiftKey(int vk)
        {
            return vk == VK_SHIFT || vk == VK_LSHIFT || vk == VK_RSHIFT;
        }

        private static bool IsWinKey(int vk)
        {
            return vk == VK_LWIN || vk == VK_RWIN;
        }

        private static bool IsRequiredModifier(int vk)
        {
            if (_reqAlt && IsAltKey(vk)) return true;
            if (_reqCtrl && IsCtrlKey(vk)) return true;
            if (_reqShift && IsShiftKey(vk)) return true;
            if (_reqWin && IsWinKey(vk)) return true;
            return false;
        }

        private static bool ModifiersMatch(bool altNow, bool ctrlNow, bool shiftNow, bool winNow)
        {
            return altNow == _reqAlt && ctrlNow == _reqCtrl && shiftNow == _reqShift && winNow == _reqWin;
        }

        private static void MaskAltMenuActivation()
        {
            try
            {
                keybd_event(VK_MENU_MASK, 0, 0, UIntPtr.Zero);
                keybd_event(VK_MENU_MASK, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
            }
            catch { }
        }

        private static string MapHoldNavAction(int vk)
        {
            switch (vk)
            {
                case VK_LEFT:
                case VK_OEM_3:
                    return "left";
                case VK_RIGHT:
                    return "right";
                case VK_UP:
                    return "up";
                case VK_DOWN:
                    return "down";
                case VK_SPACE:
                case VK_W:
                    return "hud_next";
                case VK_RETURN:
                    return "confirm";
                case VK_ESCAPE:
                    return "escape";
                case VK_F:
                    return "favorite";
                case VK_D:
                    return "audio_next";
                case VK_OEM_4:
                    return "apple_prev";
                case VK_OEM_6:
                    return "apple_next";
                default:
                    return null;
            }
        }

        private static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0 && _enabled)
            {
                int msg = wParam.ToInt32();
                KBDLLHOOKSTRUCT info = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(KBDLLHOOKSTRUCT));
                int vk = (int)info.vkCode;

                // Ignore our own synthetic mask key
                if (vk == VK_MENU_MASK)
                {
                    return CallNextHookEx(_hookId, nCode, wParam, lParam);
                }

                if (msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN)
                {
                    // 1. Trigger Alt+Q (or configured shortcut)
                    if (vk == _reqVk)
                    {
                        bool altNow = IsDown(VK_MENU) || IsDown(VK_LMENU) || IsDown(VK_RMENU);
                        bool ctrlNow = IsDown(VK_CONTROL) || IsDown(VK_LCONTROL) || IsDown(VK_RCONTROL);
                        bool shiftNow = IsDown(VK_SHIFT) || IsDown(VK_LSHIFT) || IsDown(VK_RSHIFT);
                        bool winNow = IsDown(VK_LWIN) || IsDown(VK_RWIN);

                        if (ModifiersMatch(altNow, ctrlNow, shiftNow, winNow))
                        {
                            if (_toggleMode)
                            {
                                // Toggle mode: emit once per keydown (ignore key repeat via _holdActive latch until keyup of _reqVk)
                                if (!_holdActive)
                                {
                                    _holdActive = true;
                                    if (_reqAlt) MaskAltMenuActivation();
                                    EmitType("hotkey_down");
                                }
                                return (IntPtr)1;
                            }
                            if (!_holdActive)
                            {
                                _holdActive = true;
                                _overlayLockedOpen = false;
                                if (_reqAlt) MaskAltMenuActivation();
                                EmitType("hotkey_down");
                            }
                            return (IntPtr)1; // swallow Alt+Q
                        }
                    }

                    // 2. While holding Alt (overlay active in hold mode & not locked into text search):
                    //    Swallow Arrow keys, Space (Vehicle HUD), Enter, F, D, Esc so Windows never sees Alt+Space or Alt+Left!
                    if (!_toggleMode && _holdActive && !_overlayLockedOpen)
                    {
                        string navAction = MapHoldNavAction(vk);
                        if (navAction != null)
                        {
                            if (_reqAlt) MaskAltMenuActivation();
                            EmitNav(navAction);
                            return (IntPtr)1; // completely swallow key before Windows/apps see it
                        }
                    }
                }
                else if (msg == WM_KEYUP || msg == WM_SYSKEYUP)
                {
                    if (_toggleMode)
                    {
                        if (_holdActive && (vk == _reqVk || IsRequiredModifier(vk)))
                        {
                            _holdActive = false;
                            if (_reqAlt) MaskAltMenuActivation();
                        }
                        if (vk == _reqVk) return (IntPtr)1;
                    }
                    else if (_holdActive)
                    {
                        // Swallow keyup of navigation keys while held to prevent stray events
                        if (!_overlayLockedOpen && (vk == _reqVk || MapHoldNavAction(vk) != null))
                        {
                            // If no modifier is required, releasing main key closes the overlay
                            bool hasRequiredMod = _reqAlt || _reqCtrl || _reqShift || _reqWin;
                            if (!hasRequiredMod && vk == _reqVk)
                            {
                                _holdActive = false;
                                EmitType("hotkey_up");
                            }
                            return (IntPtr)1;
                        }

                        // Primary release rule: releasing Alt (or required modifier) immediately closes the menu!
                        if (IsRequiredModifier(vk))
                        {
                            bool stillHeld = false;
                            if (_reqAlt)
                                stillHeld = (vk != VK_LMENU && IsDown(VK_LMENU)) || (vk != VK_RMENU && IsDown(VK_RMENU));
                            else if (_reqCtrl)
                                stillHeld = (vk != VK_LCONTROL && IsDown(VK_LCONTROL)) || (vk != VK_RCONTROL && IsDown(VK_RCONTROL));
                            else if (_reqShift)
                                stillHeld = (vk != VK_LSHIFT && IsDown(VK_LSHIFT)) || (vk != VK_RSHIFT && IsDown(VK_RSHIFT));
                            else if (_reqWin)
                                stillHeld = (vk != VK_LWIN && IsDown(VK_LWIN)) || (vk != VK_RWIN && IsDown(VK_RWIN));

                            if (!stillHeld)
                            {
                                _holdActive = false;
                                if (_reqAlt) MaskAltMenuActivation();
                                EmitType("hotkey_up");
                            }
                        }
                    }
                }
            }
            return CallNextHookEx(_hookId, nCode, wParam, lParam);
        }

        private static void ReadCommands()
        {
            var serializer = new JavaScriptSerializer();
            try
            {
                string line;
                while ((line = Console.ReadLine()) != null)
                {
                    if (string.IsNullOrWhiteSpace(line)) continue;
                    var dict = serializer.Deserialize<Dictionary<string, object>>(line);
                    if (dict == null) continue;
                    string cmd = dict.ContainsKey("cmd") ? Convert.ToString(dict["cmd"]) : "";
                    if (cmd == "config")
                    {
                        if (dict.ContainsKey("enabled")) _enabled = Convert.ToBoolean(dict["enabled"]);
                        if (dict.ContainsKey("alt")) _reqAlt = Convert.ToBoolean(dict["alt"]);
                        if (dict.ContainsKey("ctrl")) _reqCtrl = Convert.ToBoolean(dict["ctrl"]);
                        if (dict.ContainsKey("shift")) _reqShift = Convert.ToBoolean(dict["shift"]);
                        if (dict.ContainsKey("win")) _reqWin = Convert.ToBoolean(dict["win"]);
                        if (dict.ContainsKey("vk")) _reqVk = Convert.ToInt32(dict["vk"]);
                        if (dict.ContainsKey("toggleMode")) _toggleMode = Convert.ToBoolean(dict["toggleMode"]);
                        _holdActive = false;
                        _overlayLockedOpen = false;
                        EmitType("configured");
                    }
                    else if (cmd == "lock_open")
                    {
                        _overlayLockedOpen = true;
                        _holdActive = false;
                    }
                    else if (cmd == "reset")
                    {
                        _holdActive = false;
                        _overlayLockedOpen = false;
                    }
                    else if (cmd == "quit")
                    {
                        break;
                    }
                }
            }
            catch { }
            Application.Exit();
        }

        [STAThread]
        public static void Main()
        {
            using (Process curProcess = Process.GetCurrentProcess())
            using (ProcessModule curModule = curProcess.MainModule)
            {
                _hookId = SetWindowsHookEx(WH_KEYBOARD_LL, _proc, GetModuleHandle(curModule.ModuleName), 0);
            }

            if (_hookId == IntPtr.Zero)
            {
                EmitType("hook_error");
                return;
            }

            var readerThread = new Thread(ReadCommands) { IsBackground = true };
            readerThread.Start();

            EmitType("ready");
            Application.Run();

            if (_hookId != IntPtr.Zero)
            {
                UnhookWindowsHookEx(_hookId);
                _hookId = IntPtr.Zero;
            }
        }
    }
}
