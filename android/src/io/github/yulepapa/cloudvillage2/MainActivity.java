package io.github.yulepapa.cloudvillage2;

import android.app.Activity;
import android.os.Bundle;
import android.os.SystemClock;
import android.content.Intent;
import android.net.Uri;
import android.view.*;
import android.graphics.BitmapFactory;
import android.webkit.*;
import android.widget.Button;
import android.widget.Toast;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.util.Base64;
import org.json.*;
import java.io.*;
import java.nio.file.Files;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    static final String ORIGIN="https://appassets.androidplatform.net/";
    private volatile WebView book;
    private boolean foreground, reopenPending;
    private long lastRecovery=-1;
    private BookStore store;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private volatile String restoreText;
    private volatile byte[] export;
    private volatile boolean busy;
    private final Map<String,File> old=new ConcurrentHashMap<>();
    void full(){
        getWindow().getDecorView().setSystemUiVisibility(5894);
    }
    @Override public void onWindowFocusChanged(boolean ok){super.onWindowFocusChanged(ok);if(ok)full();}
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        store=new BookStore(new File(getNoBackupFilesDir(),"family-95"));
        io.execute(()->{
            File[] stale=store.root.listFiles(f->f.getName().startsWith("import-"));
            if(stale!=null)for(File f:stale)BookStore.discard(f);
            store.clean();
        });
        full();
        openBook();
    }
    // Keep diagnostics separate from profiles, artwork and backups. Only a
    // screen number is sent to the OS, never a profile or a picture ID.
    private volatile int scene;
    private static final class ExitHistory {
        static void mark(Activity activity,int page){
            try{
                activity.getSystemService(android.app.ActivityManager.class)
                        .setProcessStateSummary(new byte[]{95,(byte)page});
            }catch(RuntimeException ignored){} // Android may throttle updates.
        }
        static JSONArray recent(Activity activity)throws JSONException{
            JSONArray rows=new JSONArray();
            String app=activity.getPackageName();
            for(android.app.ApplicationExitInfo info:activity.getSystemService(android.app.ActivityManager.class)
                    .getHistoricalProcessExitReasons(app,0,12)){
                if(!app.equals(info.getProcessName()))continue;
                byte[] state=info.getProcessStateSummary();
                int page=state!=null&&state.length==2&&state[0]==95?state[1]:0;
                rows.put(new JSONObject().put("time",info.getTimestamp()).put("scene",page)
                        .put("reason",info.getReason()).put("status",info.getStatus())
                        .put("pss",info.getPss()));
                if(rows.length()==3)break;
            }
            return rows;
        }
    }
    @Override public void onTrimMemory(int level){
        super.onTrimMemory(level);
        if(level>=TRIM_MEMORY_RUNNING_LOW)js("window.trimBook&&window.trimBook()");
    }
    private void openBook(){
        if(isFinishing()||isDestroyed()||book!=null)return;
        reopenPending=false;
        try{
            createBook();
        }catch(RuntimeException unavailable){
            // A WebView provider can be unavailable during an update.
            releaseBook();
            showRetry();
        }
    }
    private void showRetry(){
        Button retry=new Button(this);
        retry.setText("그림책을 열지 못했어요.\n여기를 눌러 다시 열기");
        retry.setTextSize(22);
        retry.setBackgroundColor(0xff16264c);
        retry.setTextColor(0xffffffff);
        retry.setOnClickListener(v->openBook());
        setContentView(retry);
    }
    private void releaseBook(){
        WebView view=book;
        book=null;
        authOwner=null;
        if(passwordDialog!=null)passwordDialog.cancel();
        if(!busy&&!io.isShutdown())io.execute(this::clearImport);
        if(view==null)return;
        if(view.getParent() instanceof ViewGroup)((ViewGroup)view.getParent()).removeView(view);
        view.destroy();
    }
    private void createBook(){
        WebView.setWebContentsDebuggingEnabled(false);
        book=new WebView(this);
        book.setBackgroundColor(0xff16264c);
        WebSettings s=book.getSettings();
        s.setJavaScriptEnabled(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setGeolocationEnabled(false);s.setBlockNetworkLoads(true);
        s.setAllowContentAccess(false);s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportMultipleWindows(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);s.setTextZoom(100);
        book.setWebViewClient(new WebViewClient(){
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                if(view!=book)return true;
                getSharedPreferences("runtime",MODE_PRIVATE).edit()
                        .putLong("time",System.currentTimeMillis()).putInt("scene",scene)
                        .putBoolean("crash",detail.didCrash()).apply();
                // A dead view cannot run JS. A new one reads the last committed
                // book. Never reset storage or automatically retry in a loop.
                releaseBook();
                if(isFinishing()||isDestroyed())return true;
                long now=SystemClock.elapsedRealtime();
                if(lastRecovery>=0&&now-lastRecovery<30000){
                    showRetry();
                }else{
                    lastRecovery=now;
                    reopenPending=true;
                    getWindow().getDecorView().post(()->{
                        if(foreground&&reopenPending)openBook();
                    });
                }
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){return true;}
            @Override public boolean shouldOverrideUrlLoading(WebView view,String u){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                Uri url=req.getUrl();
                try{
                    if(view!=book||!url.toString().startsWith(ORIGIN)||url.getUserInfo()!=null
                            ||(req.isForMainFrame()&&!(ORIGIN+"index.html").equals(url.toString()))||!"GET".equals(req.getMethod()))throw new IOException();
                    String path=url.getPath().substring(1);
                    if(!path.matches("[a-zA-Z0-9_./-]+")||path.contains("..")||path.startsWith("/"))throw new IOException();
                    String mime=path.endsWith(".html")?"text/html":path.endsWith(".js")?"application/javascript":
                    path.endsWith(".css")?"text/css":path.endsWith(".json")?"application/json":path.endsWith(".webp")?"image/webp":
                    path.endsWith(".mp3")?"audio/mpeg":path.endsWith(".ttf")?"font/ttf":path.endsWith(".svg")?"image/svg+xml":
                    path.endsWith(".png")?"image/png":path.endsWith(".woff")?"font/woff":path.endsWith(".ogg")?"audio/ogg":"application/octet-stream";
                    InputStream src;
                    if(path.matches("draw/[a-f0-9]{64}.png"))src=new ByteArrayInputStream(store.picture(path.substring(5,69)));
                    else if(path.startsWith("legacy/")){
                        File f=old.get(path.substring(7));if(f==null)throw new IOException();
                        src=new FileInputStream(f);
                    }else src=getAssets().open(path,android.content.res.AssetManager.ACCESS_STREAMING);
                    WebResourceResponse resp=new WebResourceResponse(mime,(mime.startsWith("text")||mime.equals("application/javascript")||mime.equals("application/json"))?"utf-8":null,src);
                    Map<String,String> headers=new HashMap<>();
                    headers.put("Cache-Control","no-store");
                    headers.put("X-Content-Type-Options","nosniff");
                    resp.setResponseHeaders(headers);
                    return resp;
                }catch(Exception bad){return new WebResourceResponse("text/plain","utf-8",404,"Unavailable",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
            }
        });
        book.addJavascriptInterface(new Local(book),"Village");
        setContentView(book);
        book.loadUrl(ORIGIN+"index.html");
    }
    void js(String script){runOnUiThread(()->{if(book!=null&&!isFinishing())book.evaluateJavascript(script,null);});}
    @Override public void onBackPressed(){
        if(book==null)finish();
        else js("if(window.backInBook)window.backInBook()");
    }
    @Override public void onPause(){
        stopWord();
        foreground=false;
        if(book!=null){js("window.pauseBook&&window.pauseBook()");book.onPause();}
        super.onPause();
    }
    @Override public void onResume(){
        super.onResume();
        foreground=true;
        if(reopenPending){openBook();return;}
        if(book!=null){book.onResume();js("window.wakeBook&&window.wakeBook()");}
    }
    @Override public void onDestroy(){
        stopWord();
        if(narrator!=null){narrator.shutdown();narrator=null;}
        wipe(backupSecret);backupSecret=null;
        io.execute(this::clearImport);
        io.shutdown();
        reopenPending=false;
        releaseBook();
        super.onDestroy();
    }
    private char[] backupSecret;
    private int activeRequest;
    private WebView transferOwner;
    private volatile BookStore pending;
    private volatile String stagedBook;
    private android.app.AlertDialog passwordDialog;
    private WebView authOwner;
    private boolean switchGuard;
    private boolean deviceGate(){
        return getSharedPreferences("runtime",MODE_PRIVATE).getBoolean("deviceGate",false);
    }
    private boolean hasLock(){
        return getSystemService(android.app.KeyguardManager.class).isDeviceSecure();
    }
    private void authResult(boolean ok){
        WebView target=authOwner;authOwner=null;
        if(target==null||target!=book)return;
        if(ok&&switchGuard)getSharedPreferences("runtime",MODE_PRIVATE).edit()
                .putBoolean("deviceGate",!deviceGate()).apply();
        target.evaluateJavascript("window.parentResult&&parentResult("+ok+")",null);
    }
    private void authenticate(WebView target,boolean toggle){
        if(target!=book||authOwner!=null)return;
        authOwner=target;switchGuard=toggle;
        try{
            if(!hasLock()){authResult(false);return;}
            // Use the system credential screen without requesting USE_BIOMETRIC.
            // Keep this permission-free path until a supported equivalent is available.
            // A missing system handler or cancellation never grants access.
            Intent intent=getSystemService(android.app.KeyguardManager.class)
                    .createConfirmDeviceCredentialIntent("구름마을 보호자 확인","기기 잠금을 확인해 주세요.");
            if(intent==null)authResult(false);else startActivityForResult(intent,4);
        }catch(RuntimeException e){authResult(false);}
    }
    private static void wipe(char[] secret){if(secret!=null)Arrays.fill(secret,'\0');}
    private void askPassword(boolean creating,java.util.function.Consumer<char[]> next){
        if(book==null||book!=transferOwner||isFinishing()||isDestroyed()){finishFile("cancel");return;}
        android.widget.LinearLayout layout=new android.widget.LinearLayout(this);
        layout.setOrientation(android.widget.LinearLayout.VERTICAL);
        int pad=(int)(20*getResources().getDisplayMetrics().density);
        layout.setPadding(pad,pad/2,pad,0);
        android.widget.TextView note=new android.widget.TextView(this);
        note.setText(creating?"별명·작품·휴지통까지 함께 보호해요. 비밀번호를 잊으면 이 백업은 열 수 없어요.":"백업할 때 정한 비밀번호를 입력해 주세요.");
        layout.addView(note);
        android.widget.EditText first=new android.widget.EditText(this),second=new android.widget.EditText(this);
        for(android.widget.EditText edit:new android.widget.EditText[]{first,second}){
            edit.setHint(edit==first?"백업 비밀번호 (8자 이상)":"비밀번호 확인");
            edit.setSingleLine(true);
            edit.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
            edit.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_EXTRACT_UI);
            edit.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(128)});
            edit.setSaveEnabled(false);edit.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
            if(creating||edit==first)layout.addView(edit);
        }
        android.widget.ScrollView scroll=new android.widget.ScrollView(this);scroll.addView(layout);
        android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(this)
                .setTitle(creating?"작품 안전하게 보관하기":"백업 열기").setView(scroll)
                .setNegativeButton("취소",(d,w)->finishFile("cancel"))
                .setPositiveButton(creating?"저장 위치 선택":"열기",null).create();
        passwordDialog=dialog;
        dialog.setOnCancelListener(d->finishFile("cancel"));
        dialog.setOnDismissListener(d->{first.getText().clear();second.getText().clear();passwordDialog=null;});
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.show();
        dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            android.text.Editable input=first.getText();
            if(Character.codePointCount(input,0,input.length())<8||android.text.TextUtils.getTrimmedLength(input)==0){
                first.setError("8자 이상 입력해 주세요.");return;
            }
            if(creating&&!android.text.TextUtils.equals(input,second.getText())){
                second.setError("두 비밀번호가 달라요.");return;
            }
            char[] password=new char[input.length()];input.getChars(0,input.length(),password,0);
            dialog.dismiss();next.accept(password);
        });
    }
    private void clearImport(){
        BookStore stage=pending;
        pending=null;stagedBook=null;restoreText=null;
        if(stage!=null)BookStore.discard(stage.root);
    }
    private void finishFile(String result){
        runOnUiThread(()->{
            wipe(backupSecret);backupSecret=null;
            WebView target=transferOwner;
            transferOwner=null;activeRequest=0;export=null;busy=false;
            if(target!=null&&target==book&&!isFinishing()&&!isDestroyed())
                target.evaluateJavascript("window.fileResult&&fileResult("+JSONObject.quote(result)+")",null);
            else if(pending!=null&&!io.isShutdown())io.execute(this::clearImport);
        });
    }
    private void pick(WebView owner,int type,byte[] png){
        runOnUiThread(()->{
            if(busy||book!=owner||isFinishing())return;
            export=png;transferOwner=owner;busy=true;
            if(type==1)askPassword(true,key->{backupSecret=key;picker(1);});
            else picker(type);
        });
    }
    private void picker(int type){
        try{
            Intent intent=new Intent(type==2?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT);
            intent.setType(type==3?"image/png":type==2?"*/*":"application/octet-stream");
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            if(type!=2)intent.putExtra(Intent.EXTRA_TITLE,(type==3?"CloudVillage-Art-":"CloudVillage-Backup-")
                    +System.currentTimeMillis()+(type==3?".png":".cvbackup"));
            activeRequest=type;
            startActivityForResult(intent,type);
        }catch(Exception e){finishFile("error");}
    }
    private InputStream input(Uri uri)throws IOException{
        InputStream in=getContentResolver().openInputStream(uri);
        if(in==null)throw new IOException();
        return new BufferedInputStream(in);
    }
    private void readBackup(Uri uri,char[] password){
        try{
            clearImport();
            File dir=Files.createTempDirectory(store.root.toPath(),"import-").toFile();
            pending=new BookStore(dir);
            try(InputStream in=input(uri)){
                stagedBook=password==null?pending.restore(in):BackupFile.read(in,password,pending);
            }
            if(new JSONObject(stagedBook).getInt("schema")!=95)throw new IOException();
            for(String ref:BookStore.refs(stagedBook)){
                android.graphics.Bitmap decoded=BitmapFactory.decodeFile(new File(pending.media,ref).getAbsolutePath());
                if(decoded==null)throw new IOException("png");
                decoded.recycle();
            }
            restoreText=stagedBook;finishFile(password==null?"legacy":"restore");
        }catch(Exception bad){clearImport();finishFile(password==null?"error":"locked");}
        finally{wipe(password);}
    }
    @Override public void onActivityResult(int request,int result,Intent intent){
        super.onActivityResult(request,result,intent);
        if(request==4){authResult(result==RESULT_OK);return;}
        if(request<1||request>3||request!=activeRequest||!busy)return;
        activeRequest=0;
        Uri uri=intent==null?null:intent.getData();
        if(result!=RESULT_OK||uri==null||book!=transferOwner){finishFile("cancel");return;}
        if(!"content".equals(uri.getScheme())){finishFile("error");return;}
        final char[] password=backupSecret;backupSecret=null;
        io.execute(()->{
            try{
                if(request==2){
                    int magic;
                    try(InputStream in=input(uri)){magic=in.read();}
                    if(magic=='P')readBackup(uri,null);
                    else if(magic=='C')runOnUiThread(()->askPassword(false,key->io.execute(()->readBackup(uri,key))));
                    else finishFile("error");
                    return;
                }
                String state=null;
                try(OutputStream stream=getContentResolver().openOutputStream(uri,"wt")){
                    if(request==3)stream.write(export);else state=BackupFile.write(store,stream,password);
                }
                if(request==1){
                    try(InputStream verify=input(uri)){
                        if(!state.equals(BackupFile.read(verify,password,null)))throw new IOException();
                    }catch(Exception bad){finishFile("verify");return;}
                }
                finishFile("saved");
            }catch(Exception bad){finishFile("error");}
            finally{wipe(password);}
        });
    }
    private TextToSpeech narrator;
    private String pendingWord;
    private boolean ready, explicitRequest;
    private void stopWord(){
        pendingWord=null;
        if(narrator!=null)narrator.stop();
    }
    private void speak(){
        if(pendingWord==null||!foreground||isDestroyed())return;
        String word=pendingWord;
        pendingWord=null;
        if(!ready||narrator.speak(word,TextToSpeech.QUEUE_FLUSH,null,"zodiac")!=TextToSpeech.SUCCESS){
            if(explicitRequest)Toast.makeText(this,"기기에 한국어 음성을 설치하면 낱말을 들을 수 있어요.",Toast.LENGTH_SHORT).show();
        }
    }
    private void sayLocal(String word,boolean explicit){
        explicitRequest=explicit;
        stopWord();
        pendingWord=word;
        if(narrator!=null){if(ready)speak();return;}
        narrator=new TextToSpeech(this,status->getWindow().getDecorView().post(()->{
            if(isDestroyed()||narrator==null)return;
            if(status==TextToSpeech.SUCCESS){
                Set<Voice> available=narrator.getVoices();
                if(available!=null)for(Voice voice:available){
                    if(!voice.getLocale().getLanguage().equals("ko")||voice.isNetworkConnectionRequired()
                            ||voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))continue;
                    if(narrator.setVoice(voice)==TextToSpeech.SUCCESS){
                        narrator.setSpeechRate(.78f);
                        ready=true;
                        break;
                    }
                }
            }
            if(!ready){narrator.shutdown();narrator=null;}
            speak();
        }));
    }
    public final class Local {
        @JavascriptInterface public void speakWord(String word,boolean explicit){
            if(BookWords.has(word))
                runOnUiThread(()->{if(owner==book&&foreground)sayLocal(word,explicit);});
        }
        @JavascriptInterface public void stopWord(){
            runOnUiThread(()->{if(owner==book)MainActivity.this.stopWord();});
        }
        private final WebView owner;
        Local(WebView owner){this.owner=owner;}
        @JavascriptInterface public void markScreen(int page){
            if(page<1||page>8||page==scene)return;
            scene=page;
            if(android.os.Build.VERSION.SDK_INT>=30)ExitHistory.mark(MainActivity.this,page);
        }
        @JavascriptInterface public String diagnostics(){
            try{
                android.content.SharedPreferences pref=getSharedPreferences("runtime",MODE_PRIVATE);
                JSONObject result=new JSONObject().put("time",pref.getLong("time",0))
                        .put("scene",pref.getInt("scene",0)).put("crash",pref.getBoolean("crash",false));
                if(android.os.Build.VERSION.SDK_INT>=30)result.put("exits",ExitHistory.recent(MainActivity.this));
                return result.toString();
            }catch(Exception unavailable){return "";}
        }
        // Only stage a content-addressed PNG here. JS must still accept this
        // revision before the visible book can point at the new drawing.
        @JavascriptInterface public boolean stageInk(int token,String raw){
            if(owner!=book||token<=0||raw==null||raw.length()>3*BookStore.MB)return false;
            try{
                io.execute(()->{
                    String hash=persist(raw);
                    runOnUiThread(()->{
                        if(book==owner&&!isFinishing())owner.evaluateJavascript(
                                "window.inkStored&&window.inkStored("+token+","+JSONObject.quote(hash)+")",null);
                    });
                });
                return true;
            }catch(RejectedExecutionException stopped){return false;}
        }
        @JavascriptInterface public String load(boolean previous){
            try{return store.load(previous?"previous.json":"book.json");}catch(Exception err){return "!";}
        }
        @JavascriptInterface public boolean removePermanently(String json){
            try{
                if(owner!=book||json==null||json.length()>BookStore.MAX||new JSONObject(json).getInt("schema")!=95)return false;
                store.purge(json);return true;
            }catch(Exception ex){return false;}
        }
        @JavascriptInterface public boolean commit(String json,boolean guard){
            try{if(owner!=book||json==null||json.length()>BookStore.MAX||new JSONObject(json).getInt("schema")!=95)return false;store.commit(json,guard);return true;}catch(Exception err){return false;}
        }
        @JavascriptInterface public String persist(String raw){
            try{return owner==book&&raw!=null&&raw.length()<=3*BookStore.MB?store.store(Base64.decode(raw,Base64.DEFAULT)):"";}catch(Exception err){return "";}
        }
        @JavascriptInterface public boolean secureGate(){return owner==book&&deviceGate();}
        @JavascriptInterface public boolean lockAvailable(){return owner==book&&hasLock();}
        @JavascriptInterface public void authorize(boolean toggle){
            runOnUiThread(()->authenticate(owner,toggle));
        }
        @JavascriptInterface public String checkpoint(){
            try{return owner==book?store.load("checkpoint.json"):"";}catch(Exception e){return "";}
        }
        @JavascriptInterface public boolean cleanupPending(){
            return new File(store.root,"cleanup.pending").exists();
        }
        @JavascriptInterface public void abandon(){
            if(owner==book&&!busy&&!io.isShutdown())io.execute(MainActivity.this::clearImport);
        }
        @JavascriptInterface public boolean importBook(String next,boolean guard){
            if(owner!=book||busy||stagedBook==null||pending==null||next==null||next.length()>BookStore.MAX)return false;
            busy=true;transferOwner=owner;
            io.execute(()->{
                String result="error";
                try{
                    if(owner!=book||new JSONObject(next).getInt("schema")!=95)throw new IOException();
                    store.publish(pending,stagedBook,next,guard);
                    result="imported";
                }catch(Exception ignored){}finally{clearImport();finishFile(result);}
            });
            return true;
        }
        @JavascriptInterface public String restored(){String s=restoreText;restoreText=null;return s;}
        @JavascriptInterface public void backup(){pick(owner,1,null);}
        @JavascriptInterface public void restore(){pick(owner,2,null);}
        @JavascriptInterface public void image(String raw){
            if(owner!=book||busy||raw==null||raw.length()>3*BookStore.MB)return;
            try{byte[] png=Base64.decode(raw,Base64.DEFAULT);BookStore.png(png,1152);pick(owner,3,png);}catch(Exception e){finishFile("error");}
        }
        @JavascriptInterface public void quit(){runOnUiThread(()->finish());}
        @JavascriptInterface public String legacy(){
            try{
                File folder=new File(getNoBackupFilesDir(),"weathercolor-preview");
                if(!folder.isDirectory())return "";
                File pf=new File(folder,"progress.json.bak");if(!pf.isFile())pf=new File(folder,"progress.json");
                JSONObject prev=pf.exists()?new JSONObject(new String(BookStore.read(pf,BookStore.MB),StandardCharsets.UTF_8)):new JSONObject();
                JSONArray epochs=prev.optJSONArray("paintEpoch"),completed=prev.optJSONArray("done");
                HashSet<String> stars=new HashSet<>();
                if(completed!=null)for(int i=0;i<completed.length();i++)stars.add(completed.getString(i));
                JSONArray cards;
                try(InputStream in=getAssets().open("catalog.json")){
                    cards=new JSONObject(new String(BookStore.bounded(in,BookStore.MB),StandardCharsets.UTF_8)).getJSONArray("illustrations");
                }
                JSONArray found=new JSONArray();
                for(int i=0;i<cards.length();i++){
                    JSONObject c=cards.getJSONObject(i);
                    String id=c.getString("id");int mode=c.getInt("mode");
                    String ep=epochs!=null?epochs.optString(mode,""):"";
                    if(!ep.isEmpty()&&!ep.matches("[a-f0-9]{32}"))continue;
                    String name=id+(ep.isEmpty()?"":".r"+ep)+".png"+(c.getBoolean("broad")?".broad.png":"");
                    File f=new File(folder,name+".bak");if(!f.isFile())f=new File(folder,name);
                    boolean has=f.isFile()&&f.length()>0&&f.length()<2*BookStore.MB;
                    if(has){
                        BitmapFactory.Options opt=new BitmapFactory.Options();opt.inJustDecodeBounds=true;
                        BitmapFactory.decodeFile(f.getAbsolutePath(),opt);
                        has=opt.outWidth==384&&opt.outHeight==384;
                    }
                    if(!has&&!stars.contains(id))continue;
                    String file=(i+1)+".png";if(has)old.put(file,f);
                    found.put(new JSONObject().put("n",i+1).put("done",stars.contains(id)).put("image",has));
                }
                return found.toString();
            }catch(Exception e){return "!";}
        }
    }
}
