# Pre-requisites
Create a GitHub account if you don’t already have one   
Send the GitHub account to JPK to get access

# Overall Structure
There is a server-side component under /node that runs a simple web server and distributes content.
The static content is stored under /web. This is the content server by the web server.

# Node
## DocPress
Besides serving static content, the Node server can also serve Google Docs files.

Ask JPK for more info :-) (Description coming soon)

## Environment Variables
We leverage dotenvx to manage variables. To use dotenvx, it requires the .env.keys file to be in the conf/env directory. Ask JPK for this.

Once that is set, you can view variables by entering:
```
pnpm exec dotenvx get --format eval -f conf/.env
```

To update an environment variable, enter:
```
pnpm exec dotenvx set VARIABLE value -f conf/.env 
```

To override local environment variables, create a file .env.local at the root level of the project. These will supersede the values 

# Web
## /site/static/images
Contains images used throughout the site
Prefixes should be used based on the type of image:
* logo- for logos
* benefit- for benefit images
* architecture- for diagrams
* icon- for icons
* screenshot- for screenshots

## /site/includes
Shared website components, such as /site/includes/navbar.html which is the HTML that goes on the top of every page.

## /site/pages
These are where all the main pages are, and where most of the work should be done.

# Page Structure
We use Nunjucks for templating. Metadata at the top of the page can then be used as variables. Here are the general docs:
https://mozilla.github.io/nunjucks/templating.html

Link to how to do an if statement based on a variable:
https://mozilla.github.io/nunjucks/templating.html#if

# Editing
## Setting Up
* Run `git clone https://github.com/bespoken/website`
* Run `nvm install 22.9.0`
* Run `nvm use`
* Run `npm install pnpm -g`
* Run `pnpm install` in the terminal window

## Preview
Run `pnpm start` in the terminal window  
Click on the link shown in the console (should be http://localhost:3000)

## Pushing changes
Commit the changes 
* Click Source Control
* Enter Commit Description
* Press Commit Button,
* Push the changes

Create a Pull Request
* Go to the “Checks” tab on the PR - you can see the changes live here

# Key Things to Double-Check
Add new pages to the sitemap.xml  
Make sure img tags have “alt” tags with descriptions [TODO]  
Make sure to NOT commit to the main branch  

# Tools To Use
Use Pixlr for editing images (JPK has an account)
* Changing colors
* Re-sizing and cropping
* Combining images

Use remove.bg for remove background from images and make them transparent

Use boxy SVG for editing SVG images:
https://boxy-svg.com/

Use iStockPhoto for getting new images  
You can sign-up for a free one-month trial account   
MAKE SURE TO CANCEL BEFORE ONE MONTH ENDS - they charge for the rest of the year if you don’t (hundreds of dollars)   
Images should be around 400 x 200
