I want to create set of tools that can be used by AI agent to do QA task. Tools can be agent skills, MCPs, etc.

here is the tasks that need to be cried out by QA person.

# 1.Test Path discovery skill : 
This refers to figuring out exactly what pages to go what buttons to click, what forms t fill, etc to conduct the test. usually the test plan QA person receives is something like this:

AD-002: I can see all my boxes (Inventory List)
Steps
1. **Go to the boxes room**: Navigate to `/admin/inventory`.
2. **See the list**: Verify you can see a list of products with `data-testid="admin-inventory-table"`.
3. **Look at a box**: Find a product card with `data-testid="admin-inventory-row"`.
4. **Check the title**: Verify the product name is visible in `data-testid="admin-product-title"`.
5. **Check the SKU**: Verify the SKU is visible in `data-testid="admin-product-sku"`.
6. **Check the count**: Verify the stock number is visible in `data-testid="admin-product-inventory"`.

here to view the admin page, you have to login first. it's never mentioned. So QA should figure out this by exploring the site. which means QA should do initial exploration of the site and save the results to file before conducting the test. This exploration will be further explained later.

When executing tests there should be 2 phases:
1. phase 1 : path discovery  :  this phase is where QA person explore the site/page for give test plan. This explore should be done using a playwright. at first it should launch the browser and go to specific page and report back what sort of element it has. then after analyzing it against the test plan, QA person should make the next decision (eg: test plan say click on login button. The page has a button with button text called login. so next thing to do is click the button). Like this QA person step by step figure out what to do next. for each actions the QA figure out, he should store the playwright equalent action in some file. (eg :await page.getByRole('button').click()). So by the end of the test plan QA agent have a complete test block with all the actions required to conduct the test. This phase is expected to be slow and time consuming.



# 2.Test execution skill
Once the QA person has clear playwright script with all the actions to conduct the test and assert it. And since it is saved to a file, next time QA person want to execute that test, it does not again do the exploration. it just execute the playwright script.

