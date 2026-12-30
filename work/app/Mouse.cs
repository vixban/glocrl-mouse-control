using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("GLOCRL Mouse Control")]
[assembly: AssemblyProduct("GLOCRL Mouse Control")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program
{
    internal static readonly string Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "XYLO Mouse");
    internal static readonly string Bin = Path.Combine(Root, "bin", "1.0");
    internal static readonly string Gdpi = Path.Combine(Bin, "gdpi.exe");
    static readonly Assembly Bundle = Assembly.GetExecutingAssembly();
    internal static byte[] Resource(string name)
    {
        using (var gzip = new GZipStream(Bundle.GetManifestResourceStream(name), CompressionMode.Decompress))
        using (var bytes = new MemoryStream()) { gzip.CopyTo(bytes); return bytes.ToArray(); }
    }
    static string Hash(byte[] data)
    {
        using (var sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(data));
    }
    internal static void Extract(string name)
    {
        string path = Path.Combine(Bin, name);
        var bytes = Resource(name);
        if (File.Exists(path) && Hash(File.ReadAllBytes(path)) == Hash(bytes)) return;
        var temp = path + "." + Guid.NewGuid().ToString("N");
        File.WriteAllBytes(temp, bytes);
        if (File.Exists(path)) File.Replace(temp, path, null);
        else File.Move(temp, path);
    }

    [STAThread]
    static void Main()
    {
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) => {
            string name = new AssemblyName(e.Name).Name;
            if (name == "Microsoft.Web.WebView2.Core" || name == "Microsoft.Web.WebView2.WinForms")
                return Assembly.Load(Resource(name + ".dll"));
            return null;
        };
        try {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Directory.CreateDirectory(Bin);
            Extract("WebView2Loader.dll");
            Extract("gdpi.exe");
            Extract("Notices.txt");
            Extract("Model-O-Preview.html");
            Run();
        } catch (Exception ex) { Error(ex); }
    }

    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run() { Application.Run(new MouseWindow()); }

    internal static void Error(Exception ex)
    {
#if CHECK
        File.WriteAllText("error.txt", ex.ToString());
#else
        MessageBox.Show("GLOCRL Mouse Control could not start.\n\n" + ex.GetBaseException().Message,
            "GLOCRL Mouse Control", MessageBoxButtons.OK, MessageBoxIcon.Error);
#endif
    }
}

static class Device
{
    static readonly Regex Simple = new Regex(@"\A(?:status|profile [1-3]|poll (?:125|250|500|1000)|lod (?:low|high)|sleep (?:never|[1-9]|[1-5][0-9]|60)|--profile [1-3] (?:debounce (?:[0-9]|1[0-6])|stage [1-4]))\z");
    static readonly Regex Light = new Regex(@"\Alighting (?:off|(?:glorious|wave|rainbow|heartbeat|digital|(?:breathing|matrix) --color [a-fA-F0-9]{6}) --speed (?:[5-9]|[1-9][0-9]|100) --brightness (?:[0-9]|[1-9][0-9]|100)|solid --color [a-fA-F0-9]{6} --brightness (?:[0-9]|[1-9][0-9]|100))\z");
    static readonly Regex Stages = new Regex(@"\A--profile [1-3] (?:(dpi) ([0-9]{3,5})|stages ((?:[0-9]{3,5} ){1,4})--active ([1-4]))\z");
    static readonly Regex Target = new Regex(@"\AGlorious Model O Classic Wireless\s+·\s+(?:Wireless|Wired)\s+·\s+3794:A10[01]\s+·\s+firmware (?:mouse )?[0-9]");

    internal static bool Accept(string cmd)
    {
        if (String.IsNullOrEmpty(cmd) || cmd.Length > 110) return false;
        if (Simple.IsMatch(cmd) || Light.IsMatch(cmd)) return true;
        Match m = Stages.Match(cmd);
        if (!m.Success) return false;
        bool single = m.Groups[1].Success;
        var vals = m.Groups[single ? 2 : 3].Value.Trim().Split(' ');
        foreach (var value in vals)
        {
            int dpi = Int32.Parse(value);
            if (dpi < 100 || dpi > 19000 || dpi % 50 != 0) return false;
        }
        return single || Int32.Parse(m.Groups[4].Value) <= vals.Length;
    }

    static string Call(string cmd)
    {
        if (!Accept(cmd)) throw new InvalidOperationException("Check the setting and try again.");
#if CHECK
        if (cmd != "status") throw new Exception("Hardware writes are disabled in this test.");
#endif
        var info = new ProcessStartInfo(Program.Gdpi, cmd) {
            WorkingDirectory = Program.Bin, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
        };
        using (var process = Process.Start(info))
        {
            var output = process.StandardOutput.ReadToEndAsync();
            var error = process.StandardError.ReadToEndAsync();
            if (!process.WaitForExit(12000)) {
                try { process.Kill(); } catch (InvalidOperationException) {}
                throw new TimeoutException("The mouse took too long to respond. Move it and refresh.");
            }
            if (process.ExitCode != 0)
                throw new InvalidOperationException(error.Result.Trim().Length > 0 ? error.Result.Trim() : "No response from the mouse.");
            return output.Result.Trim();
        }
    }

    static string Read()
    {
        var s = Call("status");
        if (!Target.IsMatch(s)) throw new InvalidOperationException(
            s.StartsWith("Glorious Model O Classic Wireless") ? "Move the mouse to wake it and refresh." :
            "Connect your Model O Classic Wireless and disconnect other Glorious mice.");
        return s;
    }

    static readonly Mutex Lock = new Mutex(false, @"Local\XYLO.Mouse.ModelO.gdpi");
    static string lastRead;
    internal static bool StaleStage(string cmd, string previous, string fresh)
    {
        Match edit = Regex.Match(cmd, @"^--profile ([1-3]) (?:dpi|stage|stages) ");
        if (!edit.Success) return false;
        string pattern = @"(?m)^[ *] Profile " + edit.Groups[1].Value + @" +DPI [^\r\n]+";
        var prior = Regex.Match(previous ?? "", pattern);
        return !prior.Success || prior.Value != Regex.Match(fresh, pattern).Value;
    }
    internal static string Execute(string cmd)
    {
        if (!Accept(cmd)) return "error\nUnsupported setting.";
        try { if (!Lock.WaitOne(12000)) return "error\nThe mouse is busy. Try again."; }
        catch (AbandonedMutexException) {}
        bool sent = false;
        try {
            Program.Extract("gdpi.exe");
            // gdpi picks the first supported mouse. Verify its identity again before writing.
            string previous = lastRead;
            lastRead = Read();
            if (cmd == "status") return "status\n" + lastRead;
            if (StaleStage(cmd, previous, lastRead)) return "conflict\n" + lastRead;
            Call(cmd);
            sent = true;
            lastRead = Read();
            return "applied\n" + lastRead;
        }
        catch (Exception ex) {
            return (sent ? "unconfirmed\n" : "error\n") + ex.GetBaseException().Message;
        }
        finally { Lock.ReleaseMutex(); }
    }
}

sealed class MouseWindow : Form
{
    readonly WebView2 view = new WebView2();
    bool busy, closing;
    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int value, int size);
    public MouseWindow()
    {
        Text = "GLOCRL Mouse Control";
#if CHECK
        Opacity = 0.01;
        ShowInTaskbar = false;
#endif
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(6,6,7);
        AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.CenterScreen;
        float scale;
        using (var g = CreateGraphics()) scale = g.DpiX / 96f;
        var area = Screen.FromControl(this).WorkingArea;
        MinimumSize = new Size(Math.Min(area.Width, (int)(820*scale)), Math.Min(area.Height, (int)(560*scale)));
        Size = new Size(Math.Min(area.Width-18,(int)(1140*scale)),Math.Min(area.Height-18,(int)(720*scale)));
        MaximizedBounds = area;
        Padding = new Padding(4);
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor;
        view.AllowExternalDrop = false;
        Controls.Add(view);
        Shown += Init;
        FormClosing += (s,e) => {
            if (busy && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; closing = true; }
        };
    }

    protected override CreateParams CreateParams {
        get { var p = base.CreateParams; p.Style |= 0x00020000 | 0x00010000 | 0x00080000; return p; }
    }
    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int round = 2;
        try { DwmSetWindowAttribute(Handle, 33, ref round, sizeof(int)); } catch (DllNotFoundException) {}
    }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x84 && WindowState == FormWindowState.Normal) {
            Point pt = PointToClient(Cursor.Position);
            int col = pt.X<10 ? 0 : pt.X>Width-11 ? 2 : 1;
            int row = pt.Y<10 ? 0 : pt.Y>Height-11 ? 2 : 1;
            int hit = new int[]{13,12,14,10,1,11,16,15,17}[row*3+col];
            if (hit!=1) { m.Result = (IntPtr)hit; return; }
        }
        base.WndProc(ref m);
    }
    async void Init(object sender, EventArgs args)
    {
        try {
            CoreWebView2Environment.SetLoaderDllFolderPath(Program.Bin);
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Root, "WebView"));
            await view.EnsureCoreWebView2Async(env);
            var w = view.CoreWebView2;
            var s = w.Settings;
            s.IsNonClientRegionSupportEnabled = true;
            s.AreDefaultContextMenusEnabled = false;
            s.AreDevToolsEnabled = false;
            s.IsZoomControlEnabled = false;
            s.AreBrowserAcceleratorKeysEnabled = false;
            s.IsStatusBarEnabled = false;
            s.AreHostObjectsAllowed = false;
            bool first = true;
            w.NavigationStarting += (a,b) => {
                b.Cancel = !first;
                first = false;
            };
            w.NewWindowRequested += (a,b) => b.Handled = true;
            w.WebMessageReceived += OnMessage;
#if CHECK
            RunChecks();
#endif
            w.NavigateToString(Encoding.UTF8.GetString(Program.Resource("index.html")));
        } catch(Exception ex) { if (!IsDisposed) { Program.Error(ex); Close(); } }
    }

    async void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (e.Source != "about:blank") return;
        string cmd;
        try { cmd = e.TryGetWebMessageAsString(); } catch { return; }
        switch (cmd) {
            case "close": Close(); return;
            case "minimize": WindowState = FormWindowState.Minimized; return;
            case "maximize":
                MaximizedBounds = Screen.FromControl(this).WorkingArea;
                WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
                return;
            case "notices":
                Process.Start(Path.Combine(Environment.SystemDirectory, "notepad.exe"), "\"" + Path.Combine(Program.Bin,"Notices.txt") + "\"");
                return;
            case "studio": new StudioWindow().Show(this); return;
        }
        if (busy || closing) return;
        busy = true;
        string answer;
        try { answer = await Task.Run(() => Device.Execute(cmd)); }
        catch(Exception ex) { answer = "error\n" + ex.GetBaseException().Message; }
        busy = false;
        if (closing) { Close(); return; }
        if (!IsDisposed) view.CoreWebView2.PostWebMessageAsString(answer);
    }
#if CHECK
    async void RunChecks()
    {
        try { await Checks.Run(view, this); }
        catch(Exception ex) { Program.Error(ex); }
        finally { Close(); }
    }
#endif
}

sealed class StudioWindow : Form
{
    readonly WebView2 view = new WebView2();
    readonly string page = new Uri(Path.Combine(Program.Bin, "Model-O-Preview.html")).AbsoluteUri;
    bool busy;

    public StudioWindow()
    {
        Text = "GLOCRL Mouse Control · 3D Studio";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.Black;
        StartPosition = FormStartPosition.CenterParent;
        var area = Screen.FromControl(this).WorkingArea;
        MinimumSize = new Size(Math.Min(area.Width, 760), Math.Min(area.Height, 570));
        Size = new Size(Math.Min(area.Width - 20, 1280), Math.Min(area.Height - 20, 820));
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = Color.Black;
        view.AllowExternalDrop = false;
        Controls.Add(view);
        Shown += Init;
    }

    async void Init(object sender, EventArgs args)
    {
        try {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Root, "WebView"));
            await view.EnsureCoreWebView2Async(env);
            var w = view.CoreWebView2;
            w.Settings.AreDefaultContextMenusEnabled = false;
            w.Settings.AreDevToolsEnabled = false;
            w.Settings.AreHostObjectsAllowed = false;
            w.Settings.IsStatusBarEnabled = false;
            w.NavigationStarting += (a,b) => b.Cancel = !String.Equals(b.Uri, page, StringComparison.OrdinalIgnoreCase);
            w.NewWindowRequested += (a,b) => b.Handled = true;
            w.WebMessageReceived += OnMessage;
            w.Navigate(page);
        } catch (Exception ex) { if (!IsDisposed) { Program.Error(ex); Close(); } }
    }

    async void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!String.Equals(e.Source, page, StringComparison.OrdinalIgnoreCase) || busy) return;
        string cmd;
        try { cmd = e.TryGetWebMessageAsString(); } catch { return; }
        busy = true;
        string answer;
        try { answer = await Task.Run(() => Device.Execute(cmd)); }
        catch (Exception ex) { answer = "error\n" + ex.GetBaseException().Message; }
        busy = false;
        if (!IsDisposed) view.CoreWebView2.PostWebMessageAsString(answer);
    }
}
