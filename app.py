import re
import time
import requests
from flask import Flask, render_template, jsonify, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Cache configuration
cache = {
    "data": None,
    "last_updated": 0,
    "ttl": 300  # 5 minutes cache TTL
}

def clean_html_links(html_content):
    """
    Parses HTML content, fixes relative links to make them absolute,
    and returns the cleaned HTML.
    """
    if not html_content:
        return ""
    
    soup = BeautifulSoup(html_content, "html.parser")
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if href.startswith("/"):
            a["href"] = "https://docs.cloud.google.com" + href
        elif not href.startswith("http") and not href.startswith("mailto:") and not href.startswith("#"):
            a["href"] = "https://docs.cloud.google.com/bigquery/docs/" + href
        
        # Open links in a new tab
        a["target"] = "_blank"
        a["rel"] = "noopener noreferrer"
        a["class"] = a.get("class", []) + ["content-link"]
        
    return str(soup)

def parse_xml_feed(xml_content):
    """
    Parses the Atom XML feed into a structured list of individual release items.
    Each entry can contain multiple update types (Feature, Issue, Announcement, Deprecated).
    """
    soup = BeautifulSoup(xml_content, features="xml")
    entries = soup.find_all("entry")
    
    parsed_items = []
    
    for entry in entries:
        title = entry.find("title").text if entry.find("title") else "Unknown Date"
        entry_id = entry.find("id").text if entry.find("id") else ""
        link_tag = entry.find("link", rel="alternate")
        alternate_link = link_tag.get("href") if link_tag else "https://cloud.google.com/bigquery/docs/release-notes"
        
        content_tag = entry.find("content")
        if not content_tag:
            continue
            
        content_html = content_tag.text
        content_soup = BeautifulSoup(content_html, "html.parser")
        
        # BigQuery release notes partition updates under <h3> tags (e.g. Feature, Issue, Announcement, Deprecated)
        h3_tags = content_soup.find_all("h3")
        
        if not h3_tags:
            # If no <h3> categories found, treat the whole content as one general update
            cleaned_html = clean_html_links(content_html)
            text_version = content_soup.get_text().strip()
            
            parsed_items.append({
                "id": entry_id,
                "date": title,
                "type": "General",
                "content_html": cleaned_html,
                "content_text": text_version,
                "link": alternate_link
            })
            continue
            
        # Parse individual sub-updates split by <h3> tags
        for i, h3 in enumerate(h3_tags):
            update_type = h3.get_text().strip()
            
            # Extract subsequent sibling elements until the next h3 tag
            siblings = []
            next_node = h3.next_sibling
            while next_node and next_node.name != "h3":
                if next_node.name:
                    siblings.append(str(next_node))
                elif isinstance(next_node, str) and next_node.strip():
                    siblings.append(next_node)
                next_node = next_node.next_sibling
                
            sub_content_raw = "".join(siblings).strip()
            cleaned_html = clean_html_links(sub_content_raw)
            
            # Plain text for sharing (tweeting)
            sub_soup = BeautifulSoup(sub_content_raw, "html.parser")
            text_version = sub_soup.get_text().strip()
            
            # Format some characters for nicer rendering in plain text
            text_version = re.sub(r'\s+', ' ', text_version)
            
            # Create a unique ID for this granular update
            sub_id = f"{entry_id}_{i}"
            
            parsed_items.append({
                "id": sub_id,
                "date": title,
                "type": update_type,
                "content_html": cleaned_html,
                "content_text": text_version,
                "link": alternate_link
            })
            
    return parsed_items

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Check if cache is still valid
    if not force_refresh and cache["data"] and (current_time - cache["last_updated"] < cache["ttl"]):
        return jsonify({
            "status": "success",
            "source": "cache",
            "last_updated": cache["last_updated"],
            "data": cache["data"]
        })
        
    try:
        url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
        # Set a timeout for the external request
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        
        parsed_data = parse_xml_feed(response.content)
        
        # Update cache
        cache["data"] = parsed_data
        cache["last_updated"] = current_time
        
        return jsonify({
            "status": "success",
            "source": "live",
            "last_updated": current_time,
            "data": parsed_data
        })
        
    except requests.exceptions.RequestException as e:
        # If live request fails, fallback to cache if available
        if cache["data"]:
            return jsonify({
                "status": "warning",
                "message": f"Could not refresh feed: {str(e)}. Displaying cached data.",
                "source": "cache_fallback",
                "last_updated": cache["last_updated"],
                "data": cache["data"]
            })
        return jsonify({
            "status": "error",
            "message": f"Failed to fetch release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Run server on port 5001 in debug mode
    app.run(host='0.0.0.0', port=5001, debug=True)
