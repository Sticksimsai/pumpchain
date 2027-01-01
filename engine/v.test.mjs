// Checks vanity.js against the reference curve library, and that a found address signs a real Solana transaction.
import fs from 'fs';import {mintKey} from './trade.js';import {ed25519} from '@noble/curves/ed25519';import * as w from '@solana/web3.js';globalThis.location={pathname:'/'};globalThis.self=globalThis;(0,eval)(fs.readFileSync('../public/vanity.js','utf8'));
const u=w.Keypair.generate();
for(const q of [{end:'pu',any:false},{end:'ppo',any:true},{start:'Me',any:false},{start:'a',end:'b',any:true},{end:'WIF',any:true}]){const t=Date.now(),r=self.VANITY.search(q),k=mintKey(r.key);
const tx=new w.VersionedTransaction(new w.TransactionMessage({payerKey:u.publicKey,recentBlockhash:u.publicKey.toBase58(),instructions:[w.SystemProgram.createAccount({fromPubkey:u.publicKey,newAccountPubkey:k.publicKey,lamports:1,space:0,programId:u.publicKey})]}).compileToV0Message()),m=tx.message.serialize();tx.sign([u]);tx.addSignature(k.publicKey,k.sign(m));
console.log(JSON.stringify(q),r.address,k.publicKey.toBase58()===r.address,ed25519.verify(tx.signatures[1],m,k.publicKey.toBytes(),{zip215:false}),r.tries,Math.round(r.tries/(Date.now()-t))+'k/s')}
const k=mintKey();console.log('random',ed25519.verify(k.sign(Buffer.from('x')),Buffer.from('x'),k.publicKey.toBytes()));
