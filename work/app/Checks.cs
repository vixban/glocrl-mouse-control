using System;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.IO;
using System.Drawing;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

static class Checks
{
    static async Task Capture(WebView2 view,string name){
        await Task.Delay(650);
        using(var image=File.Create(name+".png"))
            await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,image);
    }
    static async Task Record(WebView2 view,string script){
        File.AppendAllText("checks.txt",await view.CoreWebView2.ExecuteScriptAsync(script)+"\n");
    }
    public static async Task Run(WebView2 view, Form window){
        File.WriteAllText("checks.txt","Starting read-only checks\n");
        string initial = "header\r\n* Profile 1   DPI 400  [800]\r\n  Profile 2   DPI [400]  1600\r\n";
        string switched = initial.Replace("400  [800]", "[400]  800");
        if(!Device.StaleStage("--profile 1 dpi 1000", initial, switched) ||
            Device.StaleStage("--profile 2 stage 2", initial, switched) ||
            Device.StaleStage("--profile 1 stages 800 1200 --active 2",initial,initial))
            throw new Exception("DPI stage guard failed");
        foreach (string cmd in new []{"--profile 1 dpi 800","--profile 1 debounce 0","--profile 3 debounce 16","--profile 1 stages 100 19000 --active 2","profile 3","status","poll 500","lod high","sleep never","lighting glorious --speed 50 --brightness 100","lighting solid --color 12aBC3 --brightness 100","lighting matrix --color 112233 --speed 5 --brightness 0","lighting off"})
            if(!Device.Accept(cmd))throw new Exception("Rejected valid command "+cmd);
        foreach (string cmd in new []{"raw 0 0 0 0","--profile 2 stage 0","--profile 2 dpi 113","--profile 3 stages 20000 --active 1","--profile 3 stages 400 --active 3","profile 4","--profile 3 debounce 17","status\n","status & calc","poll 2000","lod 0","sleep 0","lighting solid --color FFFFFF --brightness 101","lighting off extra"})
            if(Device.Accept(cmd))throw new Exception("Accepted invalid command "+cmd);
        var w=view.CoreWebView2;
        for(int i=0;i<80;i++){
            await Task.Delay(180);
            if(await w.ExecuteScriptAsync("!!window.check && !window.check.pending")=="true")break;
        }
        await Record(view,"[document.title,document.readyState,location.href,document.body?.dataset.error,document.body?.dataset.connection,document.querySelector('#fw')?.textContent,document.getElementById('feedback')?.innerText,document.getElementById('log')?.innerText, !!window.check]");
        string dims="(()=>[innerWidth,innerHeight,window.devicePixelRatio,...[...document.querySelectorAll('.controls,#stage')].map(el=>[el.clientHeight,el.scrollHeight,el.clientWidth,el.scrollWidth])])()";
        await Record(view,dims);
        await Capture(view,"live");
        if(await w.ExecuteScriptAsync("!!window.check")!="true")return;
        await Record(view,"(()=>{check.fixture();return [document.body.dataset.connection,document.getElementById('dpi').value,document.getElementById('log').innerText]})()");
        await Capture(view,"home");
        await Record(view,"[...document.querySelectorAll('button,input,select')].filter(el=>el.offsetWidth&&el.clientHeight).filter(el=>{const r=el.getBoundingClientRect();return !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).map(el=>el.id||el.innerText)");
        if(Environment.GetEnvironmentVariable("XYLO_CHECK")=="quick")return;
        await w.ExecuteScriptAsync("document.getElementById('expand').click();check.render3d.testPose(0,Math.PI/2,1.15)");
        await Capture(view,"top");
        await w.ExecuteScriptAsync("check.render3d.testPose(1.56,.1,1.13)");
        await Capture(view,"side");
        await w.ExecuteScriptAsync("check.render3d.testPose(-.2,-1.25,1.12)");
        await Capture(view,"under");
        await w.ExecuteScriptAsync("check.render3d.testPose(-2.5,.64,1.12)");
        await Capture(view,"front");
        await w.ExecuteScriptAsync("document.getElementById('expand').click();check.render3d.reset();document.getElementById('edit').click()");
        await Capture(view,"editor");
        await w.ExecuteScriptAsync("document.getElementById('sheet').close();document.getElementById('device').click()");
        await Capture(view,"info");
        await w.ExecuteScriptAsync("document.getElementById('info').close()");
        await Record(view,"window.check.test ? window.check.test() : 'Pending interactive test'");
        await Capture(view,"light");
        float scale;
        using(var g=window.CreateGraphics())scale=g.DpiX/96f;
        window.Size=new Size((int)(820*scale),(int)(560*scale));
        await Capture(view,"small");
        await Record(view,dims);
        await Record(view,"(()=>{check.mock(()=>check.receive('error\\nMouse asleep'));document.getElementById('refresh').click();return [document.body.dataset.connection,document.querySelectorAll('.controls button:enabled, .controls input:enabled, .controls select:enabled').length]})()");
        await Capture(view,"offline");
        File.AppendAllText("checks.txt","Finished\n");
    }
}
