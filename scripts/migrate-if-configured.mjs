if(process.env.VERCEL_ENV==="production"&&process.env.LM_AUTO_MIGRATE==="1"&&process.env.DATABASE_URL){
  console.log("Applying additive LM database migrations before production build...");
  await import("./migrate.mjs");
}else{
  console.log("Skipping automatic LM migrations (production opt-in and DATABASE_URL required).");
}
