package io.github.yulepapa.cloudvillage2;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;

/** Version 1. A fresh salt and IV prefix per export. Each record is independently
 * authenticated so Android never has to buffer a whole album to verify a tag.
 * Record zero is the book. Its authenticated references determine the exact PNG set.
 * The record number is part of the nonce. No filenames or profile names in headers. */
final class BackupFile {
    private static final byte[] MAGIC={'C','V','B','K',1};
    private static final int ROUNDS=600000, SALT=16, PREFIX=8, TAG=16;
    private final byte[] header=new byte[MAGIC.length+SALT+PREFIX];
    private final SecretKey key;
    private int index;

    private BackupFile(char[] password,DataInputStream in)throws Exception{
        if(password.length<8||password.length>128)throw new IOException("password length");
        if(in==null){
            new SecureRandom().nextBytes(header);
            System.arraycopy(MAGIC,0,header,0,MAGIC.length);
        }else{
            in.readFully(header);
            if(!Arrays.equals(MAGIC,Arrays.copyOf(header,MAGIC.length)))throw new IOException("format");
        }
        PBEKeySpec spec=new PBEKeySpec(password,Arrays.copyOfRange(header,MAGIC.length,MAGIC.length+SALT),ROUNDS,256);
        try{
            byte[] bytes=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            try{key=new SecretKeySpec(bytes,"AES");}finally{Arrays.fill(bytes,(byte)0);}
        }finally{spec.clearPassword();}
    }
    private Cipher cipher(int mode)throws Exception{
        byte[] iv=new byte[12];
        System.arraycopy(header,header.length-PREFIX,iv,0,PREFIX);
        java.nio.ByteBuffer.wrap(iv).putInt(PREFIX,index++);
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(mode,key,new GCMParameterSpec(128,iv));
        cipher.updateAAD(header);
        return cipher;
    }
    private void writeRecord(DataOutputStream out,byte[] plain)throws Exception{
        byte[] data=cipher(Cipher.ENCRYPT_MODE).doFinal(plain);
        out.writeInt(data.length);
        out.write(data);
    }
    private byte[] readRecord(DataInputStream in,int limit)throws Exception{
        int n=in.readInt();
        if(n<=TAG||n>limit+TAG)throw new IOException("record length");
        byte[] data=new byte[n];in.readFully(data);
        return cipher(Cipher.DECRYPT_MODE).doFinal(data);
    }
    static String write(BookStore source,OutputStream output,char[] password)throws Exception{
        String state=source.load("book.json");
        Set<String> refs=BookStore.inventory(state);
        int left=BookStore.BUDGET;
        BackupFile file=new BackupFile(password,null);
        DataOutputStream out=new DataOutputStream(output);
        out.write(file.header);
        file.writeRecord(out,state.getBytes(StandardCharsets.UTF_8));
        for(String ref:new TreeSet<>(refs)){
            byte[] data=source.picture(ref);
            BookStore.png(data,384);
            if((left-=data.length)<0)throw new IOException("size");
            file.writeRecord(out,data);
        }
        out.flush();
        return state;
    }
    /** A null destination checks the saved file without importing it. */
    static String read(InputStream input,char[] password,BookStore destination)throws Exception{
        DataInputStream in=new DataInputStream(input);
        BackupFile file=new BackupFile(password,in);
        String state=new String(file.readRecord(in,BookStore.MAX),StandardCharsets.UTF_8);
        int left=BookStore.BUDGET;
        for(String ref:new TreeSet<>(BookStore.inventory(state))){
            byte[] data=file.readRecord(in,Math.min(left,2*BookStore.MB));
            left-=data.length;
            if(!BookStore.sha(data).equals(ref))throw new IOException("reference");
            BookStore.png(data,384);
            if(destination!=null)destination.store(data);
        }
        if(in.read()!=-1)throw new IOException("trailing bytes");
        return state;
    }
}
