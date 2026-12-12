import json
import os
import time
import requests

script_dir = os.path.dirname(os.path.abspath(__file__))
output_dir = os.path.join(script_dir, "OPCA_Cards")
os.makedirs(output_dir, exist_ok=True)

headers = {"User-Agent": "OPCADownloader/1.0", "Accept": "application/json"}

url = "https://api.scryfall.com/cards/search?q=set%3Aopca"
cards_manifest = []

while url:
  res = requests.get(url, headers=headers)
  data = res.json()

  if res.status_code != 200:
    print(f"API Error ({res.status_code}): {data.get('details', data)}")
    break

  for card in data.get("data", []):
    num = card["collector_number"].zfill(2)
    name = "".join(c for c in card["name"] if c.isalnum() or c in " -_").strip()
    filename = f"{num}_{name}.png"
    img_url = card["image_uris"]["png"]

    # Determine whether the card is a Plane or Phenomenon
    type_line = card.get("type_line", "")
    card_type = "Phenomenon" if "Phenomenon" in type_line else "Plane"

    # Download and save the PNG
    img_data = requests.get(img_url, headers=headers).content
    file_path = os.path.join(output_dir, filename)
    with open(file_path, "wb") as f:
      f.write(img_data)

    # Add entry to the JavaScript manifest
    cards_manifest.append({
        "id": num,
        "name": card["name"],
        "type": card_type,
        "img": f"OPCA_Cards/{filename}",
    })

    print(f"Saved [{card_type}]: {filename}")
    time.sleep(0.1)

  url = data.get("next_page") if data.get("has_more") else None

# Write the JavaScript array file for your web app
js_path = os.path.join(script_dir, "cards.js")
with open(js_path, "w", encoding="utf-8") as f:
  f.write(f"const ALL_CARDS = {json.dumps(cards_manifest, indent=2)};\n")

print(f"\nDone! Downloaded {len(cards_manifest)} cards to: {output_dir}")
print(f"Generated card manifest at: {js_path}")