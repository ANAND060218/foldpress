"""Exercise the device-only library with a local photo. No login or uploads."""
import os
from importlib.util import find_spec
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv('FP_TEST', 'http://localhost:3100').rstrip('/')
assert base in ('http://localhost:3100', 'https://preview-2yt4--foldpress.amplify.app')
with sync_playwright() as w:
    b = w.chromium.launch(channel='chrome', headless=True)
    p = b.new_page(viewport={'width':1440,'height':960})
    p.set_default_timeout(30000)
    errors, uploads = [], []
    p.on('pageerror', lambda e: errors.append(str(e)[:160]))
    p.on('request', lambda r: uploads.append(r.method) if r.method in ('POST','PUT','PATCH') and b'data:image/' in (r.post_data_buffer or b'') else None)
    p.on('dialog', lambda d:d.accept())
    def click(t):
        p.get_by_role('button', name=t, exact=True).first.click()
    def library():
        click('Shapes')
        click('My cast')
    try:
        assert p.goto(base+'/#read/home',timeout=125000).status == 200
        click('Remix')
        click('Photo')
        photo = Path(find_spec('skimage').origin).parent/'data'/'astronaut.png'
        p.locator('input[type=file]').first.set_input_files(str(photo))
        click('Remove background')
        click('Isolate person')
        p.get_by_text('Check fine edges.',exact=False).wait_for(timeout=135000)
        click('Apply cutout')
        click('Save to cast')
        p.get_by_label('Cast name').fill('Astra')
        p.get_by_label('Cast tag').select_option('Person')
        thumbs = set()
        finishes = p.get_by_label('Avatar finish')
        options = finishes.locator('option').all_text_contents()
        assert len(options)==5
        for finish in options:
            finishes.select_option(label=finish)
            p.wait_for_function("prev=>{const img=document.querySelector('.castExample img');return img?.naturalWidth>0 && !prev.includes(img.src)}",arg=list(thumbs))
            thumb = p.locator('.castExample img').get_attribute('src')
            assert len(thumb)<=18000
            thumbs.add(thumb)
        click('Save preset')
        library()
        expect(p.locator('.castGrid img')).to_have_count(1)
        p.locator('.castActions').get_by_text('Rename').click()
        p.get_by_label('Cast name').fill('Nova')
        click('Save changes')
        click('Nova')
        print('PASS cutout, 5 thumbnail finishes, rename and insert')
        click('Shapes')
        p.get_by_label('Find art').fill('car')
        click('automobile')
        expect(p.get_by_role('button',name='Save to cast',exact=True)).to_have_count(1)
        click('Save to cast')
        p.get_by_label('Cast tag').select_option('Object')
        p.get_by_label('Cast name').fill('Taxi')
        click('Save preset')
        p.locator('.castForm').wait_for(state='detached')
        p.goto(base+'/#read/home')
        p.reload()
        click('Remix')
        library()
        expect(p.locator('.castPortrait')).to_have_count(2)
        p.locator('.castGrid > div').filter(has_text='Taxi').get_by_text('Delete').click()
        expect(p.locator('.castPortrait')).to_have_count(1)
        print('PASS illustration, persistence, delete')
        click('Ask AI')
        click('Story Director')
        p.get_by_label('Recurring character').select_option('Nova')
        p.get_by_label('Story prompt').fill('Nova takes off. The stars dance. The rocket returns home.')
        click('Create 8-page preview')
        expect(p.locator('.reviewPages .art')).to_have_count(8)
        expect(p.locator('.reviewPages .art image')).to_have_count(8)
        click('Accept')
        expect(p.locator('.surface image').first).to_be_visible()
        click('Undo')
        assert not errors and not uploads,(errors,uploads)
        print('PASS recurring cast on 8 pages, accept and undo, no image in network writes')
    finally:
        p.screenshot(path='tmp/avatar-state.png')
        b.close()
