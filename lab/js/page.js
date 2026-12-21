// The parts of the page every guide shares. Has to load before anything that looks for them.
document.getElementById("guide").innerHTML = `
    <div class="lesson">
      <h1 class="hidden" id="title"></h1>
      <section class="step" id="step" aria-label="Steps">
        <header>
          <div id="phases" aria-hidden="true"></div>
          <button id="back" type="button" aria-label="Previous step"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
          <button id="next" type="button" aria-label="Next step"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
        </header>
        <h2><span class="hidden" id="count"></span><span id="step-title"></span></h2>
        <p id="step-text" role="status"></p>
        <code id="want" hidden></code>
      </section>
      <div class="tab"><nav class="files" id="files" aria-label="Guides"></nav><div><button id="again" type="button">Start over</button><button id="reset" type="button">Reset code</button></div></div>
      <div class="code"><textarea id="code" spellcheck="false" aria-label="Code"></textarea></div>
    </div>

    <div class="right">
      <div class="desk">
        <div id="bench"><output id="rpm">0 RPM</output>
          <div class="wiring" id="wiring"></div>
        </div>
        <aside class="bin" id="bin" aria-label="Parts"></aside>
      </div>
      <div class="controls">
          <div class="gamepad" role="group" aria-label="Gamepad 1">
            <svg viewBox="0 0 300 196" aria-hidden="true"><path d="M80 30c22-5 40 2 70 2s48-7 70-2c42 6 56 40 66 88 9 44 4 76-18 78-25 2-38-30-60-40-12-5-18-2-26-2h-64c-8 0-14-3-26 2-22 10-35 42-60 40-22-2-27-34-18-78 10-48 24-82 66-88z" fill="#2c3f66"/><path d="M80 30c22-5 40 2 70 2s48-7 70-2c30 4 46 23 55 50-12-24-30-38-56-41-24-3-44 3-69 3s-45-6-69-3c-26 3-44 17-56 41 9-27 25-46 55-50z" fill="#40568a"/><circle cx="68" cy="82" r="37" fill="#1d2a47"/></svg>
            <button class="top" type="button" data-button="left_trigger" style="left:38px;top:0" aria-label="Left trigger">LT</button>
            <button class="top" type="button" data-button="left_bumper" style="left:38px;top:20px" aria-label="Left bumper">LB</button>
            <button class="top" type="button" data-button="right_trigger" style="right:38px;top:0" aria-label="Right trigger">RT</button>
            <button class="top" type="button" data-button="right_bumper" style="right:38px;top:20px" aria-label="Right bumper">RB</button>
            <button class="d" type="button" data-button="dpad_up" style="left:57px;top:50px" aria-label="D-pad up"></button>
            <button class="d" type="button" data-button="dpad_left" style="left:36px;top:71px" aria-label="D-pad left"></button>
            <button class="d" type="button" data-button="dpad_right" style="left:78px;top:71px" aria-label="D-pad right"></button>
            <button class="d" type="button" data-button="dpad_down" style="left:57px;top:92px" aria-label="D-pad down"></button>
            <button class="round" type="button" data-button="y" style="left:217px;top:42px;--c:#e0a800">Y</button>
            <button class="round" type="button" data-button="x" style="left:189px;top:68px;--c:#2468c9">X</button>
            <button class="round" type="button" data-button="b" style="left:245px;top:68px;--c:#cf2e25">B</button>
            <button class="round" type="button" data-button="a" style="left:217px;top:94px;--c:#2f9a3f">A</button>
            <div data-stick="left_stick" style="left:88px;top:108px" tabindex="0" role="application" aria-label="Left stick. Use the arrow keys."><span></span></div>
            <div data-stick="right_stick" style="left:160px;top:108px" tabindex="0" role="application" aria-label="Right stick. Use the arrow keys."><span></span></div>
          </div>
        <section class="ds" aria-label="Driver Station">
          <div class="bar">
            <b id="link">Robot Connected</b>
            <span class="user" id="user1"><svg width="20" height="13" viewBox="0 0 20 13" fill="currentColor" aria-hidden="true"><path d="M5 0h10c4 0 5 5 5 9 0 3-1 4-2 4-2 0-3-4-5-4H7c-2 0-3 4-5 4-1 0-2-1-2-4 0-4 1-9 5-9z"/></svg>User 1</span>
            <span class="volts">12.5 V</span>
          </div>
          <div class="op">
            <strong id="opname"></strong>
            <div class="dial">
              <button id="init" type="button">INIT</button>
              <button id="play" type="button" aria-label="Play" hidden><svg width="46" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 2l17 10L5 22z"/></svg></button>
              <button id="stop" type="button" aria-label="Stop" hidden><svg width="36" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 2h20v20H2z"/></svg></button>
            </div>
          </div>
          <div class="tele">
            <p id="msg" role="status"></p>
            <div id="telemetry"></div>
          </div>
        </section>
      </div>
    </div>`;
