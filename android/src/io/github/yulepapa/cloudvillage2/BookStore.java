package io.github.yulepapa.cloudvillage2;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.regex.*;
import java.util.zip.*;

final class BookStore {
    final File root, media;
    static final int MB=1024*1024, MAX=4*MB, BUDGET=192*MB, MAX_PICTURES=6000;
    static final Pattern REF=Pattern.compile("\"([a-f0-9]{64})\"");
    static final Pattern ID=Pattern.compile("[a-f0-9]{64}");
    BookStore(File folder){
        root=folder; media=new File(root,"tiles");
        media.mkdirs();
    }
    static byte[] bounded(InputStream input, int limit) throws IOException {
        ByteArrayOutputStream buf=new ByteArrayOutputStream();
        byte[] block=new byte[16384];
        int n;
        while((n=input.read(block))!=-1){
            if(n>limit-buf.size())throw new IOException("size");
            buf.write(block,0,n);
        }
        return buf.toByteArray();
    }
    static byte[] read(File f,int limit) throws IOException {
        try(FileInputStream input=new FileInputStream(f)){return bounded(input,limit);}
    }
    static String sha(byte[] data) throws Exception{
        StringBuilder hex=new StringBuilder(64);
        for(byte b:MessageDigest.getInstance("SHA-256").digest(data))
            hex.append("0123456789abcdef".charAt((b>>4)&15)).append("0123456789abcdef".charAt(b&15));
        return hex.toString();
    }
    static void atomic(File dest,byte[] bytes) throws Exception {
        File temp=File.createTempFile("new",".part",dest.getParentFile());
        try{
            try(FileOutputStream s=new FileOutputStream(temp)){
                s.write(bytes);s.getFD().sync();
            }
            Files.move(temp.toPath(),dest.toPath(),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
        }finally{temp.delete();}
    }
    static Set<String> refs(String s){
        Set<String> values=new HashSet<>(); Matcher m=REF.matcher(s);
        while(m.find())values.add(m.group(1));
        return values;
    }
    static Set<String> inventory(String state)throws IOException{
        if(!state.startsWith("{")||!state.endsWith("}")||state.getBytes(StandardCharsets.UTF_8).length>MAX)
            throw new IOException("metadata");
        Set<String> ids=refs(state);
        if(ids.size()>MAX_PICTURES)throw new IOException("count");
        return ids;
    }
    static int i32(byte[] d,int i){return ((d[i]&255)<<24)|((d[i+1]&255)<<16)|((d[i+2]&255)<<8)|(d[i+3]&255);}
    static void png(byte[] d,int size) throws IOException{
        if(d.length<40||d.length>2*MB||i32(d,0)!=0x89504e47||i32(d,4)!=0x0d0a1a0a||i32(d,12)!=0x49484452||i32(d,16)!=size||i32(d,20)!=size)throw new IOException("PNG");
    }
    byte[] picture(String key) throws Exception{
        if(!ID.matcher(key).matches())throw new IOException("key");
        byte[] bytes=read(new File(media,key),2*MB);
        if(!sha(bytes).equals(key))throw new IOException("digest");
        return bytes;
    }
    synchronized String store(byte[] bytes) throws Exception{
        png(bytes,384);String key=sha(bytes);
        File f=new File(media,key);
        if(!f.exists()||!sha(read(f,2*MB)).equals(key))atomic(f,bytes);
        return key;
    }
    String load(String file) throws IOException{
        File f=new File(root,file);
        if(!f.isFile())return "";
        return new String(read(f,MAX),StandardCharsets.UTF_8);
    }
    synchronized void commit(String s,boolean guard)throws Exception{
        commit(s,guard,false);
    }
    private void commit(String s,boolean guard,boolean purging)throws Exception{
        byte[] b=s.getBytes(StandardCharsets.UTF_8);
        if(b.length>MAX||!s.startsWith("{")||!s.endsWith("}"))throw new IOException("metadata");
        for(String name:refs(s))if(!new File(media,name).isFile())throw new IOException("missing");
        File f=new File(root,"book.json");
        if(f.exists()&&!purging&&f.length()<=MAX){
            byte[] last=read(f,MAX);
            if(!guard&&Arrays.equals(last,b))return;
            if(guard)atomic(new File(root,"previous.json"),last);
            else if(last.length>1&&last[0]=='{'&&last[last.length-1]=='}')
                atomic(new File(root,"checkpoint.json"),last);
        }
        atomic(f,b);
    }
    synchronized void purge(String next)throws Exception{
        String previous=load("previous.json"),checkpoint=load("checkpoint.json");
        Files.deleteIfExists(new File(root,"previous.json").toPath());
        try{
            Files.deleteIfExists(new File(root,"checkpoint.json").toPath());
            commit(next,false,true);
        }
        catch(Exception err){
            if(!checkpoint.isEmpty())atomic(new File(root,"checkpoint.json"),checkpoint.getBytes(StandardCharsets.UTF_8));
            if(!previous.isEmpty())atomic(new File(root,"previous.json"),previous.getBytes(StandardCharsets.UTF_8));
            throw err;
        }
        sweep(next);
    }
    boolean sweep(String next){
        Set<String> keep=refs(next);
        File[] entries=media.listFiles();
        boolean ok=entries!=null;
        if(entries!=null)for(File f:entries)if(ID.matcher(f.getName()).matches()&&!keep.contains(f.getName())&&!f.delete())ok=false;
        File retry=new File(root,"cleanup.pending");
        try{
            if(ok)Files.deleteIfExists(retry.toPath());else retry.createNewFile();
        }catch(IOException ignored){ok=false;}
        return ok;
    }
    // Only unreferenced intermediate edits from previous sessions are collected.
    synchronized void clean(){
        try{
            String main=load("book.json");
            if(!main.contains("\"list\"")||!main.endsWith("}"))return;
            String needed=main+load("previous.json")+load("checkpoint.json");
            if(new File(root,"cleanup.pending").exists())sweep(needed);
            Set<String> keep=refs(needed);
            File[] arr=media.listFiles();
            if(arr!=null)for(File f:arr){
                if(System.currentTimeMillis()-f.lastModified()>86400000L&&!keep.contains(f.getName()))f.delete();
            }
        }catch(Exception ignored){}
    }
    // Only publish a verified import after the UI confirms the complete book.
    // A failed publish can leave no references from the active book to partial data.
    synchronized void publish(BookStore stage,String raw,String next,boolean guard)throws Exception{
        Set<String> needed=inventory(raw);
        if(!needed.equals(inventory(next)))throw new IOException("changed references");
        List<File> added=new ArrayList<>();
        try{
            for(String ref:needed){
                File dest=new File(media,ref);
                if(!dest.exists())added.add(dest);
                store(stage.picture(ref));
            }
            commit(next,guard);
        }catch(Exception error){
            for(File file:added)file.delete();
            throw error;
        }
    }
    static void discard(File dir){
        File[] children=dir.listFiles();
        if(children!=null)for(File f:children){
            if(f.isDirectory()&&!Files.isSymbolicLink(f.toPath()))discard(f);
            else f.delete();
        }
        dir.delete();
    }
    static void entry(ZipOutputStream zip,String name,byte[] data)throws IOException {
        zip.putNextEntry(new ZipEntry(name));zip.write(data);zip.closeEntry();
    }
    synchronized void backup(OutputStream out)throws Exception{
        String state=load("book.json");
        Set<String> ids=inventory(state);
        int left=BUDGET;
        try(ZipOutputStream zip=new ZipOutputStream(out)){
            byte[] b=state.getBytes(StandardCharsets.UTF_8);
            entry(zip,"book.json",b);
            entry(zip,"book.sha256",sha(b).getBytes(StandardCharsets.UTF_8));
            for(String ref:ids){
                byte[] data=picture(ref);
                if((left-=data.length)<0)throw new IOException("size");
                entry(zip,ref+".png",data);
            }
        }
    }
    synchronized String restore(InputStream in)throws Exception{
        // Only a complete ZIP is accepted. Check the central directory as well as
        // the sequential checksums. Never extract an entry using its supplied name.
        File tmp=File.createTempFile("legacy-", ".part",root);
        try{
            try(OutputStream out=new FileOutputStream(tmp)){
                byte[] block=new byte[16384];
                int left=BUDGET+MAX+8*MB,n;
                while((n=in.read(block))!=-1){
                    if((left-=n)<0)throw new IOException("archive size");
                    out.write(block,0,n);
                }
            }
            try(ZipFile directory=new ZipFile(tmp);InputStream source=new FileInputStream(tmp)){
                if(directory.size()>MAX_PICTURES+2)throw new IOException("entry count");
                return readEntries(source,directory);
            }
        }finally{tmp.delete();}
    }
    private String readEntries(InputStream in,ZipFile directory)throws Exception{
        int rem=BUDGET;
        try(ZipInputStream zip=new ZipInputStream(in)){
            ZipEntry e=zip.getNextEntry();
            if(e==null||!"book.json".equals(e.getName()))throw new IOException("header");
            byte[] b=bounded(zip,MAX);String s=new String(b,StandardCharsets.UTF_8);
            e=zip.getNextEntry();
            if(e==null||!"book.sha256".equals(e.getName())||!sha(b).equals(new String(bounded(zip,64),StandardCharsets.UTF_8)))throw new IOException("header");
            Set<String> wanted=inventory(s);
            if(directory.size()!=wanted.size()+2||directory.getEntry("book.json")==null||
               directory.getEntry("book.sha256")==null)throw new IOException("directory");
            while((e=zip.getNextEntry())!=null){
                byte[] bytes=bounded(zip,Math.min(rem,2*MB));rem-=bytes.length;
                String key=sha(bytes);
                if(!wanted.remove(key)||!e.getName().equals(key+".png")||directory.getEntry(e.getName())==null)throw new IOException("entry");
                store(bytes);
            }
            if(!wanted.isEmpty())throw new IOException("incomplete");
            return s; // caller validates the profile schema and asks before committing
        }
    }
}
