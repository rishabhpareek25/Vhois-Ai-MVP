import ast

with open('/opt/vhois-ai-demo-product/be/app/routes/bot.py') as f:
    source = f.read()

class GetVisitor(ast.NodeVisitor):
    def visit_Call(self, node):
        if isinstance(node.func, ast.Attribute) and node.func.attr == 'get':
            print(f"Line {node.lineno}: {ast.unparse(node)}")
        self.generic_visit(node)

GetVisitor().visit(ast.parse(source))
