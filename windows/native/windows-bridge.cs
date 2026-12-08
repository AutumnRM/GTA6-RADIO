using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Management;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Automation;
using System.Windows.Forms;
using Microsoft.Win32;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace RadioDialWindowsBridge
{
    internal enum EDataFlow { eRender = 0, eCapture = 1, eAll = 2 }
    internal enum ERole { eConsole = 0, eMultimedia = 1, eCommunications = 2 }

    [StructLayout(LayoutKind.Sequential)]
    internal struct PROPERTYKEY
    {
        public Guid fmtid;
        public uint pid;
    }

    [StructLayout(LayoutKind.Explicit)]
    internal struct PROPVARIANT
    {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(8)] public IntPtr ptr;
        [FieldOffset(8)] public uint uintVal;
    }

    [ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IPropertyStore
    {
        int GetCount(out uint cProps);
        int GetAt(uint iProp, out PROPERTYKEY pkey);
        int GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDevice
    {
        int Activate(ref Guid iid, uint dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
        int OpenPropertyStore(uint stgmAccess, out IPropertyStore ppProperties);
        int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
        int GetState(out uint pdwState);
    }

    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceCollection
    {
        int GetCount(out uint pcDevices);
        int Item(uint nDevice, out IMMDevice ppDevice);
    }

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceEnumerator
    {
        int EnumAudioEndpoints(EDataFlow dataFlow, uint dwStateMask, out IMMDeviceCollection ppDevices);
        int GetDefaultAudioEndpoint(EDataFlow dataFlow, ERole role, out IMMDevice ppEndpoint);
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    internal class MMDeviceEnumeratorCom { }

    [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioEndpointVolume
    {
        int RegisterControlChangeNotify(IntPtr pNotify);
        int UnregisterControlChangeNotify(IntPtr pNotify);
        int GetChannelCount(out uint pnChannelCount);
        int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
        int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
        int GetMasterVolumeLevel(out float pfLevelDB);
        int GetMasterVolumeLevelScalar(out float pfLevel);
        int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
        int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
        int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
        int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
        int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
        int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }

    [ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioClient
    {
        int Initialize(int ShareMode, int StreamFlags, long hnsBufferDuration, long hnsPeriodicity, IntPtr pFormat, IntPtr AudioSessionGuid);
        int GetBufferSize(out uint pNumBufferFrames);
        int GetStreamLatency(out long phnsLatency);
        int GetCurrentPadding(out uint pNumPaddingFrames);
        int IsFormatSupported(int ShareMode, IntPtr pFormat, out IntPtr ppClosestMatch);
        int GetMixFormat(out IntPtr ppDeviceFormat);
    }

    [StructLayout(LayoutKind.Sequential)]
    internal struct WAVEFORMATEX
    {
        public ushort wFormatTag;
        public ushort nChannels;
        public uint nSamplesPerSec;
        public uint nAvgBytesPerSec;
        public ushort nBlockAlign;
        public ushort wBitsPerSample;
        public ushort cbSize;
    }

    [ComImport, Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IPolicyConfig
    {
        int GetMixFormat(string pszDeviceName, IntPtr ppFormat);
        int GetDeviceFormat(string pszDeviceName, int bDefault, IntPtr ppFormat);
        int ResetDeviceFormat(string pszDeviceName);
        int SetDeviceFormat(string pszDeviceName, IntPtr pEndpointFormat, IntPtr mixFormat);
        int GetProcessingPeriod(string pszDeviceName, int bDefault, IntPtr pmftDefaultPeriod, IntPtr pmftMinimumPeriod);
        int SetProcessingPeriod(string pszDeviceName, IntPtr pmftPeriod);
        int GetShareMode(string pszDeviceName, IntPtr pMode);
        int SetShareMode(string pszDeviceName, IntPtr mode);
        int GetPropertyValue(string pszDeviceName, ref PROPERTYKEY key, out PROPVARIANT pv);
        int SetPropertyValue(string pszDeviceName, ref PROPERTYKEY key, ref PROPVARIANT pv);
        int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string pszDeviceName, ERole role);
        int SetEndpointVisibility(string pszDeviceName, int bVisible);
    }

    [ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")]
    internal class PolicyConfigClientCom { }

    internal static class Program
    {
        private static readonly object _writeLock = new object();
        private static readonly JavaScriptSerializer _json = new JavaScriptSerializer { MaxJsonLength = 10 * 1024 * 1024 };

        private static ulong _prevIdle = 0;
        private static ulong _prevKernel = 0;
        private static ulong _prevUser = 0;
        private static bool _hasCpuBaseline = false;
        private static bool _caffeineActive = false;
        private static bool _nvmlReady = false;
        private static IntPtr _nvmlDevice = IntPtr.Zero;
        private static double? _cachedCpuTempC = null;
        private static long _lastCpuTempTick = 0;

        [StructLayout(LayoutKind.Sequential)]
        private struct NvmlUtilization
        {
            public uint gpu;
            public uint memory;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct NvmlMemory
        {
            public ulong total;
            public ulong free;
            public ulong used;
        }

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
        private static extern int nvmlInit_v2();

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
        private static extern int nvmlShutdown();

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
        private static extern int nvmlDeviceGetHandleByIndex_v2(uint index, out IntPtr device);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
        private static extern int nvmlDeviceGetUtilizationRates(IntPtr device, out NvmlUtilization utilization);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
        private static extern int nvmlDeviceGetMemoryInfo(IntPtr device, out NvmlMemory memory);

        [DllImport("nvml.dll", CallingConvention = CallingConvention.Cdecl)]
        private static extern int nvmlDeviceGetTemperature(IntPtr device, uint sensorType, out uint temp);

        private static void InitNvml()
        {
            try
            {
                if (nvmlInit_v2() == 0 && nvmlDeviceGetHandleByIndex_v2(0, out _nvmlDevice) == 0 && _nvmlDevice != IntPtr.Zero)
                {
                    _nvmlReady = true;
                }
            }
            catch { _nvmlReady = false; }
        }

        private static Dictionary<string, object> SampleGpu()
        {
            var gpu = new Dictionary<string, object>
            {
                { "load", null },
                { "vramUsedMb", null },
                { "vramTotalMb", null },
                { "vramPercent", null },
                { "tempC", null }
            };
            if (!_nvmlReady || _nvmlDevice == IntPtr.Zero) return gpu;
            try
            {
                NvmlUtilization util;
                if (nvmlDeviceGetUtilizationRates(_nvmlDevice, out util) == 0)
                {
                    gpu["load"] = (int)util.gpu;
                }
                NvmlMemory mem;
                if (nvmlDeviceGetMemoryInfo(_nvmlDevice, out mem) == 0 && mem.total > 0)
                {
                    double usedMb = Math.Round(mem.used / (1024.0 * 1024.0));
                    double totalMb = Math.Round(mem.total / (1024.0 * 1024.0));
                    double pct = Math.Round((double)mem.used * 100.0 / (double)mem.total, 1);
                    gpu["vramUsedMb"] = (int)usedMb;
                    gpu["vramTotalMb"] = (int)totalMb;
                    gpu["vramPercent"] = pct;
                }
                uint temp;
                if (nvmlDeviceGetTemperature(_nvmlDevice, 0, out temp) == 0 && temp > 0 && temp < 130)
                {
                    gpu["tempC"] = (int)temp;
                }
            }
            catch { }
            return gpu;
        }

        private static double? SampleCpuTempC()
        {
            long now = Environment.TickCount;
            if (_cachedCpuTempC.HasValue && Math.Abs(now - _lastCpuTempTick) < 3000)
            {
                return _cachedCpuTempC;
            }
            _lastCpuTempTick = now;
            try
            {
                double? best = null;
                using (var searcher = new ManagementObjectSearcher("root\\CIMV2", "SELECT Name, Temperature FROM Win32_PerfFormattedData_Counters_ThermalZoneInformation"))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        string name = Convert.ToString(obj["Name"]) ?? "";
                        double kelvin = Convert.ToDouble(obj["Temperature"]);
                        double c = Math.Round(kelvin - 273.15, 0);
                        if (c >= 26 && c <= 115)
                        {
                            if (name.IndexOf("THRM", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                name.IndexOf("CPU", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                best = c;
                                break;
                            }
                            if (!best.HasValue || c > best.Value) best = c;
                        }
                    }
                }
                if (best.HasValue) _cachedCpuTempC = best;
            }
            catch { }
            return _cachedCpuTempC;
        }
        private static GlobalSystemMediaTransportControlsSessionManager _smtcManager;
        private static string _lastThumbHash = "";
        private static string _lastThumbDataUrl = "";
        private static int _lastKnownVolume = -1;

        private const uint ES_CONTINUOUS = 0x80000000;
        private const uint ES_SYSTEM_REQUIRED = 0x00000001;
        private const uint ES_DISPLAY_REQUIRED = 0x00000002;
        private const uint DEVICE_STATE_ACTIVE = 0x00000001;

        private static readonly PROPERTYKEY PKEY_Device_FriendlyName = new PROPERTYKEY
        {
            fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"),
            pid = 14
        };

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
        private struct MEMORYSTATUSEX
        {
            public uint dwLength;
            public uint dwMemoryLoad;
            public ulong ullTotalPhys;
            public ulong ullAvailPhys;
            public ulong ullTotalPageFile;
            public ulong ullAvailPageFile;
            public ulong ullTotalVirtual;
            public ulong ullAvailVirtual;
            public ulong ullAvailExtendedVirtual;
        }

        [DllImport("kernel32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GetSystemTimes(out long lpIdleTime, out long lpKernelTime, out long lpUserTime);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool GlobalMemoryStatusEx(ref MEMORYSTATUSEX lpBuffer);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern uint SetThreadExecutionState(uint esFlags);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool LockWorkStation();

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);

        [DllImport("ole32.dll")]
        private static extern int PropVariantClear(ref PROPVARIANT pvar);

        [DllImport("ole32.dll")]
        private static extern void CoTaskMemFree(IntPtr pv);

        [StructLayout(LayoutKind.Sequential)]
        private struct AccentPolicy
        {
            public int AccentState;
            public int AccentFlags;
            public uint GradientColor;
            public int AnimationId;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct WindowCompositionAttributeData
        {
            public int Attribute;
            public IntPtr Data;
            public int SizeOfData;
        }

        [DllImport("user32.dll")]
        private static extern int SetWindowCompositionAttribute(IntPtr hwnd, ref WindowCompositionAttributeData data);

        private static bool SetWindowAcrylic(long hwndVal, bool enabled, uint abgrTint)
        {
            try
            {
                IntPtr hwnd = new IntPtr(hwndVal);
                var accent = new AccentPolicy
                {
                    AccentState = enabled ? 4 : 0, // 4 = ACCENT_ENABLE_ACRYLICBLURBEHIND, 0 = DISABLED
                    AccentFlags = enabled ? 2 : 0,
                    GradientColor = enabled ? abgrTint : 0u,
                    AnimationId = 0
                };
                int size = Marshal.SizeOf(accent);
                IntPtr ptr = Marshal.AllocHGlobal(size);
                try
                {
                    Marshal.StructureToPtr(accent, ptr, false);
                    var data = new WindowCompositionAttributeData
                    {
                        Attribute = 19, // WCA_ACCENT_POLICY
                        Data = ptr,
                        SizeOfData = size
                    };
                    SetWindowCompositionAttribute(hwnd, ref data);
                    return true;
                }
                finally
                {
                    Marshal.FreeHGlobal(ptr);
                }
            }
            catch
            {
                return false;
            }
        }

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        private static extern IntPtr GetDC(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);

        [DllImport("gdi32.dll")]
        private static extern int SetStretchBltMode(IntPtr hdc, int iStretchMode);

        [DllImport("gdi32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool StretchBlt(
            IntPtr hdcDest, int nXOriginDest, int nYOriginDest, int nWidthDest, int nHeightDest,
            IntPtr hdcSrc, int nXOriginSrc, int nYOriginSrc, int nWidthSrc, int nHeightSrc, uint dwRop);

        private static string CaptureDisplayBackdrop(int x, int y, int width, int height)
        {
            if (width <= 0 || height <= 0) return "";
            IntPtr srcDc = IntPtr.Zero;
            try
            {
                int targetW = Math.Min(640, width);
                int targetH = Math.Max(1, (int)Math.Round((double)height * targetW / width));
                srcDc = GetDC(IntPtr.Zero);
                if (srcDc == IntPtr.Zero) return "";

                using (var bmp = new Bitmap(targetW, targetH, PixelFormat.Format24bppRgb))
                using (var g = Graphics.FromImage(bmp))
                {
                    IntPtr dstDc = g.GetHdc();
                    try
                    {
                        SetStretchBltMode(dstDc, 4); // HALFTONE
                        StretchBlt(dstDc, 0, 0, targetW, targetH, srcDc, x, y, width, height, 0x00CC0020u); // SRCCOPY
                    }
                    finally
                    {
                        g.ReleaseHdc(dstDc);
                    }

                    using (var ms = new MemoryStream())
                    {
                        bmp.Save(ms, ImageFormat.Jpeg);
                        return "data:image/jpeg;base64," + Convert.ToBase64String(ms.ToArray());
                    }
                }
            }
            catch
            {
                return "";
            }
            finally
            {
                if (srcDc != IntPtr.Zero) ReleaseDC(IntPtr.Zero, srcDc);
            }
        }

        private static void Emit(object payload)
        {
            lock (_writeLock)
            {
                Console.WriteLine(_json.Serialize(payload));
                Console.Out.Flush();
            }
        }

        private static string GetDeviceFriendlyName(IMMDevice dev)
        {
            try
            {
                IPropertyStore store;
                if (dev.OpenPropertyStore(0, out store) == 0 && store != null)
                {
                    PROPERTYKEY key = PKEY_Device_FriendlyName;
                    PROPVARIANT pv;
                    if (store.GetValue(ref key, out pv) == 0)
                    {
                        try
                        {
                            if (pv.vt == 31 && pv.ptr != IntPtr.Zero)
                                return Marshal.PtrToStringUni(pv.ptr) ?? "Audio Output";
                        }
                        finally { PropVariantClear(ref pv); }
                    }
                }
            }
            catch { }
            return "Audio Output";
        }

        private static Dictionary<string, object> GetAudioInfo()
        {
            var devices = new List<Dictionary<string, object>>();
            var result = new Dictionary<string, object>
            {
                { "name", "Default Output" },
                { "volume", null },
                { "muted", false },
                { "sampleRate", null },
                { "outputCount", 0 },
                { "devices", devices }
            };

            try
            {
                var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
                string defaultId = "";
                IMMDevice endpoint;
                if (enumerator.GetDefaultAudioEndpoint(EDataFlow.eRender, ERole.eMultimedia, out endpoint) == 0 && endpoint != null)
                {
                    endpoint.GetId(out defaultId);
                    result["name"] = GetDeviceFriendlyName(endpoint);

                    Guid volGuid = typeof(IAudioEndpointVolume).GUID;
                    object volObj;
                    if (endpoint.Activate(ref volGuid, 23, IntPtr.Zero, out volObj) == 0 && volObj != null)
                    {
                        var vol = (IAudioEndpointVolume)volObj;
                        float scalar;
                        bool muted;
                        if (vol.GetMasterVolumeLevelScalar(out scalar) == 0)
                            result["volume"] = (int)Math.Round(scalar * 100);
                        if (vol.GetMute(out muted) == 0)
                            result["muted"] = muted;
                    }

                    Guid clientGuid = typeof(IAudioClient).GUID;
                    object clientObj;
                    if (endpoint.Activate(ref clientGuid, 23, IntPtr.Zero, out clientObj) == 0 && clientObj != null)
                    {
                        var client = (IAudioClient)clientObj;
                        IntPtr fmtPtr;
                        if (client.GetMixFormat(out fmtPtr) == 0 && fmtPtr != IntPtr.Zero)
                        {
                            try
                            {
                                var wfx = (WAVEFORMATEX)Marshal.PtrToStructure(fmtPtr, typeof(WAVEFORMATEX));
                                result["sampleRate"] = (int)wfx.nSamplesPerSec;
                            }
                            finally { CoTaskMemFree(fmtPtr); }
                        }
                    }
                }

                IMMDeviceCollection collection;
                if (enumerator.EnumAudioEndpoints(EDataFlow.eRender, DEVICE_STATE_ACTIVE, out collection) == 0 && collection != null)
                {
                    uint count;
                    collection.GetCount(out count);
                    result["outputCount"] = (int)count;
                    for (uint i = 0; i < count; i++)
                    {
                        IMMDevice dev;
                        if (collection.Item(i, out dev) == 0 && dev != null)
                        {
                            string id;
                            dev.GetId(out id);
                            if (!string.IsNullOrEmpty(id))
                            {
                                devices.Add(new Dictionary<string, object>
                                {
                                    { "id", id },
                                    { "name", GetDeviceFriendlyName(dev) },
                                    { "isDefault", id == defaultId }
                                });
                            }
                        }
                    }
                }
            }
            catch { }

            return result;
        }

        private static bool SetAudioOutputById(string deviceId)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(deviceId)) return false;
                var policy = (IPolicyConfig)new PolicyConfigClientCom();
                policy.SetDefaultEndpoint(deviceId, ERole.eConsole);
                policy.SetDefaultEndpoint(deviceId, ERole.eMultimedia);
                policy.SetDefaultEndpoint(deviceId, ERole.eCommunications);
                return true;
            }
            catch { return false; }
        }

        private static bool CycleAudioOutput()
        {
            try
            {
                var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
                IMMDeviceCollection collection;
                if (enumerator.EnumAudioEndpoints(EDataFlow.eRender, DEVICE_STATE_ACTIVE, out collection) != 0 || collection == null)
                    return false;

                uint count;
                collection.GetCount(out count);
                if (count <= 1) return false;

                IMMDevice currentDev;
                string currentId = "";
                if (enumerator.GetDefaultAudioEndpoint(EDataFlow.eRender, ERole.eMultimedia, out currentDev) == 0 && currentDev != null)
                {
                    currentDev.GetId(out currentId);
                }

                var ids = new List<string>();
                for (uint i = 0; i < count; i++)
                {
                    IMMDevice dev;
                    if (collection.Item(i, out dev) == 0 && dev != null)
                    {
                        string id;
                        dev.GetId(out id);
                        if (!string.IsNullOrEmpty(id)) ids.Add(id);
                    }
                }

                if (ids.Count <= 1) return false;
                int idx = ids.IndexOf(currentId);
                string nextId = ids[(idx + 1) % ids.Count];

                var policy = (IPolicyConfig)new PolicyConfigClientCom();
                policy.SetDefaultEndpoint(nextId, ERole.eConsole);
                policy.SetDefaultEndpoint(nextId, ERole.eMultimedia);
                policy.SetDefaultEndpoint(nextId, ERole.eCommunications);
                return true;
            }
            catch
            {
                return false;
            }
        }

        private static int? GetBrightness()
        {
            try
            {
                using (var searcher = new ManagementObjectSearcher("root\\WMI", "SELECT CurrentBrightness FROM WmiMonitorBrightness"))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        return Convert.ToInt32(obj["CurrentBrightness"]);
                    }
                }
            }
            catch { }
            return null;
        }

        private static bool CycleBrightness()
        {
            try
            {
                var cur = GetBrightness();
                if (!cur.HasValue) return false;
                int next = cur.Value < 40 ? 60 : cur.Value < 75 ? 90 : cur.Value < 95 ? 100 : 25;
                using (var searcher = new ManagementObjectSearcher("root\\WMI", "SELECT * FROM WmiMonitorBrightnessMethods"))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        obj.InvokeMethod("WmiSetBrightness", new object[] { (uint)1, (byte)next });
                        return true;
                    }
                }
            }
            catch { }
            return false;
        }

        private static bool? GetNightLightState()
        {
            try
            {
                const string keyPath = @"Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate";
                using (var key = Registry.CurrentUser.OpenSubKey(keyPath))
                {
                    if (key == null) return null;
                    var bytes = key.GetValue("Data") as byte[];
                    if (bytes != null && bytes.Length > 18)
                    {
                        return bytes[18] == 0x15;
                    }
                }
            }
            catch { }
            return null;
        }

        private static bool ToggleNightLight()
        {
            try
            {
                const string keyPath = @"Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate";
                using (var key = Registry.CurrentUser.OpenSubKey(keyPath, true))
                {
                    if (key == null) return false;
                    var data = key.GetValue("Data") as byte[];
                    if (data == null || data.Length < 25) return false;

                    bool currentlyOn = data[18] == 0x15;
                    byte[] next;
                    if (currentlyOn)
                    {
                        next = new byte[data.Length - 2];
                        Array.Copy(data, 0, next, 0, 22);
                        next[18] = 0x13;
                        Array.Copy(data, 24, next, 22, data.Length - 24);
                    }
                    else
                    {
                        next = new byte[data.Length + 2];
                        Array.Copy(data, 0, next, 0, 22);
                        next[18] = 0x15;
                        next[22] = 0x10;
                        next[23] = 0x00;
                        Array.Copy(data, 22, next, 24, data.Length - 22);
                    }
                    for (int i = 10; i < 15 && i < next.Length; i++)
                    {
                        if (next[i] != 0xFF) { next[i]++; break; }
                    }
                    key.SetValue("Data", next, RegistryValueKind.Binary);
                    return true;
                }
            }
            catch
            {
                return false;
            }
        }

        private static double? SampleCpuPercent()
        {
            long idleSigned, kernelSigned, userSigned;
            if (!GetSystemTimes(out idleSigned, out kernelSigned, out userSigned)) return null;
            ulong idle = (ulong)idleSigned;
            ulong kernel = (ulong)kernelSigned;
            ulong user = (ulong)userSigned;

            if (!_hasCpuBaseline)
            {
                _prevIdle = idle;
                _prevKernel = kernel;
                _prevUser = user;
                _hasCpuBaseline = true;
                return null;
            }

            ulong idleDiff = idle - _prevIdle;
            ulong kernelDiff = kernel - _prevKernel;
            ulong userDiff = user - _prevUser;
            _prevIdle = idle;
            _prevKernel = kernel;
            _prevUser = user;

            ulong total = kernelDiff + userDiff;
            if (total == 0) return 0;
            double busy = (double)(total - idleDiff) * 100.0 / (double)total;
            return Math.Round(Math.Max(0, Math.Min(100, busy)), 1);
        }

        private static Dictionary<string, object> GetTelemetry()
        {
            double? cpu = SampleCpuPercent();

            double? mem = null;
            try
            {
                var status = new MEMORYSTATUSEX { dwLength = (uint)Marshal.SizeOf(typeof(MEMORYSTATUSEX)) };
                if (GlobalMemoryStatusEx(ref status)) mem = status.dwMemoryLoad;
            }
            catch { }

            var power = SystemInformation.PowerStatus;
            string fuelKind = "unavailable";
            double? fuelPercent = null;
            bool charging = false;
            if ((power.BatteryChargeStatus & BatteryChargeStatus.NoSystemBattery) == BatteryChargeStatus.NoSystemBattery)
            {
                fuelKind = "acPower";
                fuelPercent = 100;
            }
            else if (power.BatteryLifePercent >= 0 && power.BatteryLifePercent <= 1.0f)
            {
                fuelKind = "battery";
                fuelPercent = Math.Round(power.BatteryLifePercent * 100);
                charging = power.PowerLineStatus == PowerLineStatus.Online;
            }

            var audio = GetAudioInfo();
            int curVol = -1;
            if (audio["volume"] is int)
            {
                bool muted = audio["muted"] is bool && (bool)audio["muted"];
                curVol = muted ? 0 : (int)audio["volume"];
            }
            bool volChanged = _lastKnownVolume >= 0 && curVol >= 0 && curVol != _lastKnownVolume;
            if (curVol >= 0) _lastKnownVolume = curVol;

            return new Dictionary<string, object>
            {
                { "cpu", cpu },
                { "cpuTempC", SampleCpuTempC() },
                { "memory", mem },
                { "gpu", SampleGpu() },
                { "fuel", new Dictionary<string, object>
                    {
                        { "kind", fuelKind },
                        { "percent", fuelPercent },
                        { "charging", charging }
                    }
                },
                { "audio", audio },
                { "volumeChanged", volChanged }
            };
        }

        private static Dictionary<string, object> GetVehicleStates()
        {
            var brightness = GetBrightness();
            var nightLight = GetNightLightState();
            var audio = GetAudioInfo();
            string outName = Convert.ToString(audio["name"]) ?? "SPEAKERS";

            return new Dictionary<string, object>
            {
                { "headlights", new Dictionary<string, object>
                    {
                        { "id", "headlights" },
                        { "status", brightness.HasValue ? (brightness.Value >= 95 ? "MAX" : brightness.Value + "%") : "UNAVAILABLE" },
                        { "tone", !brightness.HasValue ? "unavailable" : brightness.Value >= 95 ? "active" : "auto" }
                    }
                },
                { "nightShift", new Dictionary<string, object>
                    {
                        { "id", "nightShift" },
                        { "status", nightLight.HasValue ? (nightLight.Value ? "ON" : "OFF") : "UNAVAILABLE" },
                        { "tone", !nightLight.HasValue ? "unavailable" : nightLight.Value ? "active" : "neutral" }
                    }
                },
                { "caffeine", new Dictionary<string, object>
                    {
                        { "id", "caffeine" },
                        { "status", _caffeineActive ? "ON" : "OFF" },
                        { "tone", _caffeineActive ? "active" : "neutral" }
                    }
                },
                { "vehicleLock", new Dictionary<string, object>
                    {
                        { "id", "vehicleLock" },
                        { "status", "UNLOCKED" },
                        { "tone", "neutral" }
                    }
                },
                { "audioOutput", new Dictionary<string, object>
                    {
                        { "id", "audioOutput" },
                        { "status", outName.ToUpperInvariant() },
                        { "tone", "output" }
                    }
                }
            };
        }

        private static Task<T> AsNetTask<T>(IAsyncOperation<T> op)
        {
            var tcs = new TaskCompletionSource<T>();
            op.Completed = (info, status) =>
            {
                if (status == AsyncStatus.Completed) tcs.TrySetResult(info.GetResults());
                else if (status == AsyncStatus.Canceled) tcs.TrySetCanceled();
                else tcs.TrySetException(info.ErrorCode ?? new Exception("WinRT async failed"));
            };
            return tcs.Task;
        }

        private static async Task<GlobalSystemMediaTransportControlsSession> FindAppleMusicSessionAsync()
        {
            try
            {
                if (_smtcManager == null)
                {
                    _smtcManager = await AsNetTask(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());
                }
                if (_smtcManager == null) return null;

                var sessions = _smtcManager.GetSessions();
                foreach (var s in sessions)
                {
                    string appId = s.SourceAppUserModelId ?? "";
                    if (appId.IndexOf("AppleMusic", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        appId.IndexOf("iTunes", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        return s;
                    }
                }
            }
            catch { }
            return null;
        }

        private static async Task<Dictionary<string, object>> GetAppleMusicStateAsync()
        {
            var state = new Dictionary<string, object>
            {
                { "installed", true },
                { "sessionActive", false },
                { "playing", false },
                { "title", "" },
                { "artist", "" },
                { "album", "" },
                { "thumbnailDataUrl", "" }
            };

            try
            {
                var session = await FindAppleMusicSessionAsync();
                if (session == null) return state;

                state["sessionActive"] = true;
                var info = session.GetPlaybackInfo();
                if (info != null)
                {
                    state["playing"] = info.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
                }

                var props = await AsNetTask(session.TryGetMediaPropertiesAsync());
                if (props != null)
                {
                    string title = props.Title ?? "";
                    string artist = props.Artist ?? "";
                    string album = props.AlbumTitle ?? "";
                    state["title"] = title;
                    state["artist"] = artist;
                    state["album"] = album;

                    string key = title + "|" + artist + "|" + album;
                    if (key == _lastThumbHash && !string.IsNullOrEmpty(_lastThumbDataUrl))
                    {
                        state["thumbnailDataUrl"] = _lastThumbDataUrl;
                    }
                    else if (props.Thumbnail != null)
                    {
                        try
                        {
                            using (var stream = await AsNetTask(props.Thumbnail.OpenReadAsync()))
                            {
                                uint size = (uint)stream.Size;
                                if (size > 0 && size < 4 * 1024 * 1024)
                                {
                                    var reader = new DataReader(stream.GetInputStreamAt(0));
                                    await AsNetTask(reader.LoadAsync(size));
                                    byte[] bytes = new byte[size];
                                    reader.ReadBytes(bytes);
                                    string mime = string.IsNullOrEmpty(stream.ContentType) ? "image/png" : stream.ContentType;
                                    _lastThumbHash = key;
                                    _lastThumbDataUrl = "data:" + mime + ";base64," + Convert.ToBase64String(bytes);
                                    state["thumbnailDataUrl"] = _lastThumbDataUrl;
                                }
                            }
                        }
                        catch { }
                    }
                }
            }
            catch { }

            return state;
        }

        private static async Task<bool> RunAppleMusicCommandAsync(string action)
        {
            try
            {
                var session = await FindAppleMusicSessionAsync();
                if (session == null)
                {
                    if (action == "play")
                    {
                        Process.Start(new ProcessStartInfo("music://") { UseShellExecute = true });
                        return true;
                    }
                    return false;
                }

                switch (action)
                {
                    case "play": return await AsNetTask(session.TryPlayAsync());
                    case "pause": return await AsNetTask(session.TryPauseAsync());
                    case "toggle": return await AsNetTask(session.TryTogglePlayPauseAsync());
                    case "next": return await AsNetTask(session.TrySkipNextAsync());
                    case "previous": return await AsNetTask(session.TrySkipPreviousAsync());
                }
            }
            catch { }
            return false;
        }

        private static void TryAutoClickAppleMusicPlay()
        {
            Task.Run(async () =>
            {
                for (int attempt = 0; attempt < 8; attempt++)
                {
                    await Task.Delay(550);
                    try
                    {
                        var procs = Process.GetProcessesByName("AppleMusic");
                        if (procs.Length == 0) continue;
                        IntPtr hwnd = procs[0].MainWindowHandle;
                        if (hwnd == IntPtr.Zero) continue;

                        var root = AutomationElement.FromHandle(hwnd);
                        if (root == null) continue;

                        var buttons = root.FindAll(TreeScope.Descendants,
                            new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button));

                        foreach (AutomationElement btn in buttons)
                        {
                            string name = (btn.Current.Name ?? "").Trim();
                            if (name.Equals("Play", StringComparison.OrdinalIgnoreCase) ||
                                name.Equals("播放", StringComparison.OrdinalIgnoreCase) ||
                                name.Equals("Shuffle", StringComparison.OrdinalIgnoreCase))
                            {
                                object patternObj;
                                if (btn.TryGetCurrentPattern(InvokePattern.Pattern, out patternObj))
                                {
                                    ((InvokePattern)patternObj).Invoke();
                                    return;
                                }
                            }
                        }
                    }
                    catch { }
                }
            });
        }

        private static string ExtractExeIconBase64(string exePath)
        {
            try
            {
                if (string.IsNullOrEmpty(exePath) || !File.Exists(exePath)) return "";
                using (var icon = Icon.ExtractAssociatedIcon(exePath))
                {
                    if (icon == null) return "";
                    using (var bmp = icon.ToBitmap())
                    using (var ms = new MemoryStream())
                    {
                        bmp.Save(ms, ImageFormat.Png);
                        return "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());
                    }
                }
            }
            catch
            {
                return "";
            }
        }

        private static bool LaunchOrToggleApp(string exePath, string args)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(exePath)) return false;
                string procName = Path.GetFileNameWithoutExtension(exePath);
                var existing = Process.GetProcessesByName(procName)
                    .FirstOrDefault(p => p.MainWindowHandle != IntPtr.Zero);

                if (existing != null)
                {
                    IntPtr hWnd = existing.MainWindowHandle;
                    if (IsIconic(hWnd)) ShowWindow(hWnd, 9);
                    SetForegroundWindow(hWnd);
                    return true;
                }

                var psi = new ProcessStartInfo(exePath)
                {
                    Arguments = args ?? "",
                    UseShellExecute = true
                };
                Process.Start(psi);
                return true;
            }
            catch
            {
                return false;
            }
        }

        public static void Main()
        {
            try { SetProcessDPIAware(); } catch { }
            Console.OutputEncoding = System.Text.Encoding.UTF8;
            InitNvml();
            SampleCpuPercent();

            Emit(new Dictionary<string, object> { { "type", "ready" } });

            var cts = new CancellationTokenSource();
            Task.Run(async () =>
            {
                int tick = 0;
                while (!cts.IsCancellationRequested)
                {
                    try
                    {
                        var apple = await GetAppleMusicStateAsync();
                        Emit(new Dictionary<string, object> { { "type", "apple_state" }, { "data", apple } });

                        var tel = GetTelemetry();
                        Emit(new Dictionary<string, object> { { "type", "telemetry" }, { "data", tel } });

                        if (tick % 2 == 0)
                        {
                            Emit(new Dictionary<string, object> { { "type", "vehicle_states" }, { "data", GetVehicleStates() } });
                        }
                        tick++;
                    }
                    catch { }
                    await Task.Delay(1000);
                }
            });

            string line;
            while ((line = Console.ReadLine()) != null)
            {
                if (string.IsNullOrWhiteSpace(line)) continue;
                try
                {
                    var req = _json.Deserialize<Dictionary<string, object>>(line);
                    if (req == null) continue;
                    string cmd = req.ContainsKey("cmd") ? Convert.ToString(req["cmd"]) : "";
                    string reqId = req.ContainsKey("reqId") ? Convert.ToString(req["reqId"]) : "";

                    if (cmd == "quit") break;

                    if (cmd == "apple_cmd")
                    {
                        string action = Convert.ToString(req["action"]) ?? "";
                        bool ok = RunAppleMusicCommandAsync(action).GetAwaiter().GetResult();
                        var apple = GetAppleMusicStateAsync().GetAwaiter().GetResult();
                        Emit(new Dictionary<string, object> { { "type", "apple_state" }, { "data", apple } });
                        Emit(new Dictionary<string, object> { { "type", "reply" }, { "reqId", reqId }, { "ok", ok } });
                    }
                    else if (cmd == "apple_open_playlist")
                    {
                        string deepLink = Convert.ToString(req["deepLink"]) ?? "";
                        bool ok = false;
                        try
                        {
                            if (!string.IsNullOrWhiteSpace(deepLink))
                            {
                                Process.Start(new ProcessStartInfo(deepLink) { UseShellExecute = true });
                                TryAutoClickAppleMusicPlay();
                                ok = true;
                            }
                        }
                        catch { }
                        Emit(new Dictionary<string, object> { { "type", "reply" }, { "reqId", reqId }, { "ok", ok } });
                    }
                    else if (cmd == "vehicle_action")
                    {
                        string id = Convert.ToString(req["id"]) ?? "";
                        bool ok = false;
                        switch (id)
                        {
                            case "headlights": ok = CycleBrightness(); break;
                            case "nightShift": ok = ToggleNightLight(); break;
                            case "caffeine":
                                _caffeineActive = !_caffeineActive;
                                SetThreadExecutionState(_caffeineActive
                                    ? (ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED)
                                    : ES_CONTINUOUS);
                                ok = true;
                                break;
                            case "vehicleLock": ok = LockWorkStation(); break;
                            case "audioOutput": ok = CycleAudioOutput(); break;
                        }
                        Emit(new Dictionary<string, object> { { "type", "vehicle_states" }, { "data", GetVehicleStates() } });
                        Emit(new Dictionary<string, object> { { "type", "telemetry" }, { "data", GetTelemetry() } });
                        Emit(new Dictionary<string, object> { { "type", "reply" }, { "reqId", reqId }, { "ok", ok } });
                    }
                    else if (cmd == "extract_icon")
                    {
                        string exePath = Convert.ToString(req["exePath"]) ?? "";
                        string icon = ExtractExeIconBase64(exePath);
                        Emit(new Dictionary<string, object> { { "type", "reply" }, { "reqId", reqId }, { "ok", !string.IsNullOrEmpty(icon) }, { "iconDataUrl", icon } });
                    }
                    else if (cmd == "launch_app")
                    {
                        string exePath = Convert.ToString(req["exePath"]) ?? "";
                        string args = req.ContainsKey("args") ? Convert.ToString(req["args"]) : "";
                        bool ok = LaunchOrToggleApp(exePath, args);
                        Emit(new Dictionary<string, object> { { "type", "reply" }, { "reqId", reqId }, { "ok", ok } });
                    }
                    else if (cmd == "capture_backdrop")
                    {
                        int x = req.ContainsKey("x") ? Convert.ToInt32(req["x"]) : 0;
                        int y = req.ContainsKey("y") ? Convert.ToInt32(req["y"]) : 0;
                        int w = req.ContainsKey("width") ? Convert.ToInt32(req["width"]) : 1920;
                        int h = req.ContainsKey("height") ? Convert.ToInt32(req["height"]) : 1080;
                        string dataUrl = CaptureDisplayBackdrop(x, y, w, h);
                        Emit(new Dictionary<string, object> { { "type", "reply" }, { "reqId", reqId }, { "ok", !string.IsNullOrEmpty(dataUrl) }, { "dataUrl", dataUrl } });
                    }
                    else if (cmd == "set_acrylic")
                    {
                        long hwnd = req.ContainsKey("hwnd") ? Convert.ToInt64(req["hwnd"]) : 0;
                        bool enabled = req.ContainsKey("enabled") && Convert.ToBoolean(req["enabled"]);
                        uint tint = req.ContainsKey("tint") ? Convert.ToUInt32(req["tint"]) : 0x44101118u;
                        bool ok = hwnd != 0 && SetWindowAcrylic(hwnd, enabled, tint);
                        Emit(new Dictionary<string, object> { { "type", "reply" }, { "reqId", reqId }, { "ok", ok } });
                    }
                    else if (cmd == "set_audio_output")
                    {
                        string devId = req.ContainsKey("deviceId") ? Convert.ToString(req["deviceId"]) : "";
                        bool ok = string.IsNullOrEmpty(devId) ? CycleAudioOutput() : SetAudioOutputById(devId);
                        Emit(new Dictionary<string, object> { { "type", "vehicle_states" }, { "data", GetVehicleStates() } });
                        Emit(new Dictionary<string, object> { { "type", "telemetry" }, { "data", GetTelemetry() } });
                        Emit(new Dictionary<string, object> { { "type", "reply" }, { "reqId", reqId }, { "ok", ok } });
                    }
                }
                catch { }
            }

            if (_caffeineActive) SetThreadExecutionState(ES_CONTINUOUS);
            if (_nvmlReady) { try { nvmlShutdown(); } catch { } }
            cts.Cancel();
        }
    }
}
