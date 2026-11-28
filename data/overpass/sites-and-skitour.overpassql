[out:json][timeout:180];
area["ISO3166-1"="CH"]["admin_level"="2"]->.ch;
relation["site"="piste"](area.ch);
out body center;
way["piste:type"="skitour"](area.ch);
out geom;
relation["piste:type"="skitour"](area.ch);
out geom;
