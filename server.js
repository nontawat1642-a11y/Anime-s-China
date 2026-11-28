const express=require('express'),fs=require('fs'),path=require('path'),multer=require('multer');
const app=express(),PORT=process.env.PORT||3000,DB=path.join(__dirname,'data/db.json');
app.use(express.json({limit:'2mb'}));app.use(express.static('public'));
const upload=multer({dest:'uploads/'});const read=()=>{try{return JSON.parse(fs.readFileSync(DB))}catch{return {anime:[],ads:{}}}};const save=d=>fs.writeFileSync(DB,JSON.stringify(d,null,2));
function admin(req,res,next){if(req.headers['x-admin-password']!==process.env.ADMIN_PASSWORD)return res.status(401).json({error:'Unauthorized'});next()}
app.get('/api/catalog',(req,res)=>res.json(read()));
app.post('/api/anime',admin,(req,res)=>{let d=read(),a={id:Date.now().toString(),...req.body};d.anime.unshift(a);save(d);res.json(a)});
app.delete('/api/anime/:id',admin,(req,res)=>{let d=read();d.anime=d.anime.filter(x=>x.id!==req.params.id);save(d);res.sendStatus(204)});
app.post('/api/upload',admin,upload.single('video'),(req,res)=>{if(!req.file)return res.status(400).json({error:'missing file'});res.json({path:'/uploads/'+req.file.filename})});
app.use('/uploads',express.static('uploads'));
app.put('/api/ads',admin,(req,res)=>{let d=read();d.ads=req.body;save(d);res.json(d.ads)});
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public/index.html')));
app.listen(PORT,()=>console.log('AnimeChina listening on '+PORT));
