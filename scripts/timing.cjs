// Run with playwright-core after node build.js. An optional second argument
// points to a published copy or the downloaded standalone HTML.
'use strict'
const {chromium}=require('playwright-core')
const {pathToFileURL}=require('node:url')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const out=path.resolve(process.argv[2]||'dist')
const app=process.argv[3]||pathToFileURL(path.resolve(__dirname,'../index.html')).href
async function run(){
  fs.mkdirSync(out,{recursive:true})
  const browser=await chromium.launch({channel:process.env.PP_BROWSER||'msedge'})
  try{
    const page=await browser.newPage({locale:'en-US',offline:app.startsWith('file:'),reducedMotion:'reduce'})
    page.setDefaultTimeout(8500)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',dialog=>dialog.accept())
    const click=id=>page.click('#'+id)
    const save=async(id,name)=>{
      const [file]=await Promise.all([page.waitForEvent('download'),click(id)])
      await file.saveAs(path.join(out,name))
    }
    const read=name=>JSON.parse(fs.readFileSync(path.join(out,name),'utf8'))
    const load=async(data,valid=true)=>{
      await click('open')
      await page.setInputFiles('#files',{name:'motion.pivot.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
      if(valid){
        await page.waitForFunction(()=>!document.getElementById('importNow').disabled)
        await click('importNow')
      }else{
        await page.waitForFunction(()=>document.getElementById('fileInfo').textContent.includes('Could not read'))
        assert(await page.isDisabled('#importNow'))
        await page.keyboard.press('Escape')
      }
    }
    await page.goto(app)
    await click('f4')
    const holds=[1,1,1,1,3,1,1,1]
    assert.equal(await page.inputValue('#hold'),'1')
    await page.selectOption('#hold','3')
    assert.equal(await page.textContent('#frameTime'),'375 ms')
    assert.match(await page.textContent('#loopTime'),/1\.25 s/)
    assert.equal(await page.getAttribute('#f4','data-hold'),'3')
    await page.selectOption('#fps','10')
    assert.equal(await page.textContent('#frameTime'),'300 ms')
    await click('undo')
    assert.equal(await page.inputValue('#fps'),'8')
    await click('undo')
    assert.equal(await page.inputValue('#hold'),'1')
    await click('redo')
    assert.equal(await page.inputValue('#hold'),'3')
    await save('save','Moss-timed.pivot.json')
    const project=read('Moss-timed.pivot.json')
    assert.deepEqual(project.frames.map(f=>f.hold),holds)
    await click('resetTiming')
    assert(await page.isDisabled('#resetTiming'))
    await load(project)
    assert.equal(await page.inputValue('#hold'),'3')
    await click('export')
    assert.match(await page.textContent('#clipLabel'),/1\.25 s/)
    for(const [id,name] of [['zip','Moss-timed.zip'],['gif','Moss-timed.gif'],['comparison','Moss-timed-compare.gif'],
      ['apng','Moss-timed.png'],['json','timed.json']])await save(id,name)
    assert.deepEqual(read('timed.json').frames.map(f=>f.hold),holds)
    await page.keyboard.press('Escape')
    const rows=structuredClone(project)
    rows.rowSize=4;rows.selected=2;rows.frames[0].hold=2
    await load(rows)
    assert.equal(await page.inputValue('#clips'),'2')
    assert.equal(await page.textContent('#loopTime'),'Loop 0.75 s')
    await click('resetTiming')
    await page.selectOption('#clips','1')
    assert.equal(await page.inputValue('#hold'),'2')
    await click('undo')
    assert.equal(await page.inputValue('#clips'),'2')
    assert.equal(await page.inputValue('#hold'),'3')
    await click('export')
    await save('zip','timed-rows.zip')
    await save('gif','timed-row2.gif')
    await save('apng','timed-row2.png')
    await page.keyboard.press('Escape')
    const old=structuredClone(project)
    old.frames.forEach(f=>delete f.hold)
    await load(old)
    assert.equal(await page.inputValue('#hold'),'1')
    assert.equal(await page.textContent('#loopTime'),'Loop 1.00 s')
    old.frames[4].hold=0
    await load(old,false)
    assert.equal(await page.inputValue('#hold'),'1')
    await load(project)
    for(const lang of ['en','zh']){
      if(lang==='zh')await click('language')
      for(const width of [320,390,531,640,921,1280,1440]){
        await page.setViewportSize({width,height:890})
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
          document.getElementById('resetTiming').getBoundingClientRect().right<=innerWidth),lang+' at '+width)
      }
    }
    // Use the real play controls and a virtual clock to check both boundaries.
    await page.clock.install({time:new Date('2025-01-01T00:00:00Z')})
    await page.clock.pauseAt(new Date('2025-01-01T00:00:04Z'))
    await click('play')
    await page.clock.runFor(374)
    assert.equal(await page.textContent('#editing'),'#05')
    await page.clock.runFor(1)
    assert.equal(await page.textContent('#editing'),'#06')
    await page.clock.runFor(875)
    assert.equal(await page.textContent('#editing'),'#05')
    await click('play')
    assert.deepEqual(errors,[])
    console.log('Passed 375 ms hold, 1.25 s loop, clip scope, undo, older projects, 14 layouts and timed downloads.')
  }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
