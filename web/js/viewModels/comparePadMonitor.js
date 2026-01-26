define(['knockout','ojs/ojmoduleanimations','ojs/ojmodule-element-utils', 'ojs/ojmodule-element', 'ojs/ojbutton', 'ojs/ojinputtext'],
function ( ko,ModuleAnimations,moduleUtils) {
    class AgentMonitorModel {
        constructor(context){
            function resolveVVM(name, moduleConfig) {
                var viewPath = name !== 'oj:blank' ? 'views/comparePadMonitor/' + name + '.html' : null;
                var modelPath = name !== 'oj:blank' ? 'viewModels/comparePadMonitor/' + name : null;
                var masterPromise = Promise.all([
                    moduleUtils.createView({'viewPath':viewPath}),
                    moduleUtils.createViewModel({'viewModelPath':modelPath,params: { DepName : context.routerState.detail.dep_url}})
                ]);
                masterPromise.then(
                    function(values){
                        moduleConfig({'view':values[0],'viewModel':values[1]});
                    },
                    function(reason){}
                );
            };
      
            var self = this;

            self.onepDepType = ko.observable();

            self.router = context.parentRouter;
            
            self.connected = function () { 
                self.onepDepType(sessionStorage.getItem("Dep_Type"));
                if (sessionStorage.getItem("userName")==null) {
                    self.router.go({path : 'signin'});
                }
                else {
                    self.currentModule = ko.observable("compare_pair_mntr");
                    if (context.params.module){
                        self.currentModule(context.params.module)
                    }
                    self.moduleConfig = ko.observable({'view':[],'viewModel':null});
                    resolveVVM(self.currentModule(), self.moduleConfig);
                    self.currentModule.subscribe(function(name) {
                        resolveVVM(name, self.moduleConfig);
                    });
                }
            }

            self.currentAnimation = "fade";
            self.moduleAnimation = ko.pureComputed(() => {
                if (self.currentModule()) {
                    return ModuleAnimations[self.currentAnimation];
                }
                return null;
            });
        }
    }
    return  AgentMonitorModel;

});
