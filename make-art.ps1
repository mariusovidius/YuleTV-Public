# Offline picture-round studio. Run between shows, with GPU memory available.
param([int]$Seed = 225, [string[]]$Only)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'YuleTV\art'
$cli = Join-Path $root 'bin\sd-cli.exe'
$model = Join-Path $root 'sd_turbo.safetensors'
if (!(Test-Path $cli) -or (Get-FileHash $model).Hash -ne '3f067a1b943cf162f2b8f8588f6cf5824bd5b4c7d1d88d87164b9ca123616549') {
    throw 'Check the local stable-diffusion.cpp installation and SD-Turbo weights.'
}
$pictures = [ordered]@{
    bauble = 'one big shiny round red glass Christmas bauble ornament with gold glitter hanging from a branch of a Christmas tree'
    stocking = 'a red knitted Christmas stocking with fluffy white cuff, hanging from a festive fireplace mantel'
    candycane = 'a single classic hooked red and white striped peppermint Christmas candy cane, Christmas tree lights behind'
    wreath = 'a circular green Christmas fir wreath decorated with red berries and red velvet bow on a wooden door'
    tree = 'a complete Christmas tree decorated with golden lights, red ornaments, gold star on top and wrapped presents underneath in a cozy living room'
    gingerbread = 'a little gingerbread house with candy decorations, white icing snowy roof, Christmas lights'
    nutcracker = 'a painted wooden German Christmas nutcracker doll, wooden toy soldier figurine with a black cylindrical hat and red uniform standing on a tabletop, miniature wood carving'
    present = 'a single red Christmas gift box tied with golden ribbon and big golden bow under the Christmas tree'
    poinsettia = 'a bright red Christmas poinsettia plant in bloom surrounded by Christmas decorations'
    hat = 'one entire pointed red Santa hat with white trim on rustic wood, festive Christmas lights'
    globe = 'a beautiful glass Christmas snow globe with tiny snowy Christmas trees inside, on a red pedestal'
    holly = 'a Christmas sprig of glossy spiny green holly leaves with brilliant red holly berries, on a holiday card'
    bells = 'two shiny golden Christmas bells tied with a large red bow hanging from Christmas greenery'
    sleigh = 'traditional empty red and gold Santa Claus Christmas sleigh with curved runners full of presents on white snow at night'
    reindeer = 'one reindeer with magnificent antlers wearing a red Christmas harness with golden sleigh bells, snowy Christmas trees behind it'
    cookie = 'one classic golden brown gingerbread man cookie with thin white icing outline and tiny icing eyes and buttons next to Christmas decorations'
    lights = 'a strand of colorful glowing Christmas string lights with red blue green yellow bulbs on dark fir branches'
    star = 'a luminous golden five pointed Christmas tree topper star on the tip of a decorated Christmas tree'
    pudding = 'a traditional British round dark Christmas pudding with dripping white icing and a holly sprig with red berries on top, Christmas dinner table'
    santa = 'a jolly smiling traditional Santa Claus with a realistic long white beard, red Santa hat and red velvet coat by the Christmas tree'
    train = 'a miniature red and green toy steam train on tracks under a decorated Christmas tree surrounded by Christmas presents'
    fireplace = 'a brick fireplace with logs burning and a Christmas tree next to the roaring fire, cozy home interior, garlands, Christmas Eve'
    log = 'a traditional chocolate French Christmas yule log cake with chocolate bark frosting dusted with powdered sugar and holly berries'
    angel = 'a beautiful golden little Christmas angel ornament with wings hanging on a decorated fir tree'
}
$out = Join-Path $PSScriptRoot 'public\pictures'
New-Item -ItemType Directory -Path $out -Force | Out-Null
foreach ($name in $pictures.Keys) {
    if ($Only -and $name -notin $Only) { continue }
    Write-Host "Rendering $name"
    $prompt = "Beautiful detailed professional colour photograph of $($pictures[$name]), centered composition, closeup, soft natural lighting, rich colors, highly detailed, sharp focus"
    $artSeed=if ($Seed -eq 225 -and $name -in 'nutcracker','hat','cookie','fireplace') {1234} else {$Seed}
    & $cli -m $model -p $prompt --cfg-scale 1 --steps 4 --sampling-method euler_a -W 512 -H 512 -s $artSeed -o "$out\$name.png" *> "$root\last-render.log"
    if ($LASTEXITCODE -ne 0) { throw "Render failed. See $root\last-render.log" }
}
