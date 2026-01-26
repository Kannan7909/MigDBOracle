define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', 'ojs/ojknockout',    
    "ojs/ojmasonrylayout", "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle"
    ],
    function (oj, ko, $,app, ArrayDataProvider) {
        class AgentSetupModel {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;
                
                self.agent_name = ko.observable();
                self.dbname = ko.observable();
                self.port = ko.observable();
                self.agentValid = ko.observable();
                self.logs = ko.observable("");

                self.eatNonNumbers = (event) => {
                    let charCode = event.which ? event.which : event.keyCode;
                    let char = String.fromCharCode(charCode);
                    let replacedValue = char.replace(/[^0-9]/g, '');
                    if (char !== replacedValue) {
                        event.preventDefault();
                    }
                };

                self.dbnamesArray =  ko.observableArray([
                    { id: 1, label: 'SOURCEDB', value: 'SOURCEDB'},
                    { id: 2, label: 'TARGETDB', value: 'TARGETDB'},
                ]);

                self.dbTypesDp = new ArrayDataProvider(self.dbnamesArray, {
                    keyAttributes: 'value'
                });
                
                self.tileList = ko.observableArray([])
                self.getAgents = ()=>{
                    $.ajax({
                        url: self.DepName() + "/getAgents",
                        type: 'GET',
                        timeout: sessionStorage.getItem("timeInetrval"),
                        context: self,
                        error: function (xhr, textStatus, errorThrown) {
                            if(textStatus == 'timeout' || textStatus == 'error'){
                                // document.querySelector('#TimeoutInLoad').open();
                            }
                        },
                        success: function (data) {
                            if (data.status === "success") {
                                const mapped = data.agents.map((obj, index) => {
                                    return {
                                        name: obj.agent,          
                                        agent: obj.agent.toLowerCase().replace(/\s+/g, "_"),
                                        id: index + 1,
                                        status: ko.observable(obj.status)
                                    }
                                });      
                                self.tileList(mapped);
                            }
                        }
                    })
                }
                self.tileDataprovider = new ArrayDataProvider(self.tileList, {
                    keyAttributes: 'id'
                });

                self.menuItems = [
                    { id: 'start', label: 'Start', icon: 'oj-ux-ico-play', disabled: false },
                    { id: 'stop', label: 'Stop', icon: 'oj-ux-ico-stop', disabled: false },
                    { id: 'log', label: 'View Log', icon: 'oj-ux-ico-stop', disabled: false },
                ];

                self.handleMenuAction = function (event, tileData) {
                    const action = event.detail.selectedValue; 
                    let popup = document.getElementById('popup2');
                    popup.open('#btnGo');     
                    self.logs("")             
                    $.ajax({
                        url: self.DepName() + "/agentAction",
                        type: 'POST',
                        data: JSON.stringify({
                            agent_name: tileData.name,
                            action: action,
                        }),
                        dataType: 'json',
                        timeout: sessionStorage.getItem("timeInetrval"),
                        context: self,
                        error: function (xhr, textStatus, errorThrown) {
                            if(textStatus == 'timeout' || textStatus == 'error'){
                                // document.querySelector('#TimeoutInLoad').open();
                                console.log(textStatus);                                
                                popup.close();
                            }
                        },
                        success: function (data) {
                            console.log(data);                            
                            popup.close();
                            setTimeout(()=>{
                                self.getAgents();
                            }, 3000)
                            const output = data.output
                            self.logs(output)  
                            if(action=== "View Log"){
                                let log_popup = document.getElementById('log-popup');
                                log_popup.open('#btnGo');                          
                            }   
                        }
                    })
                };

                self.openAddAgentListener = ()=> {
                    let popup = document.getElementById('popup1');
                    popup.open('#btnGo');
                }

                self.cancelAddAgentListener = () => {
                    let popup = document.getElementById('popup1');
                    popup.close();
                }
                
                self.cancelLogListener = () => {
                    let log_popup = document.getElementById('log-popup');
                    log_popup.close(); 
                }

                self.addAgent = ()=>{
                    const valid =  self._checkValidationGroup();
                    self.cancelAddAgentListener();
                    let popup = document.getElementById('popup2');
                    popup.open('#btnGo');
                    if (valid) {
                        $.ajax({
                            url: self.DepName() + "/agentConnection",
                            type: 'POST',
                            data: JSON.stringify({
                                agent_name: self.agent_name(),
                                port: self.port(),
                                dbname: self.dbname()
                            }),
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self,
                            error: function (xhr, textStatus, errorThrown) {
                                if(textStatus == 'timeout' || textStatus == 'error'){
                                    document.querySelector('#TimeoutInLoad').open();
                                    popup.close();
                                }
                            },
                            success: function (data) {
                                popup.close();
                                self.getAgents();
                                console.log(data);                                
                            }
                        })
                    }
                }

                self._checkValidationGroup = () => {
                    const agentValidator = document.getElementById('AgentAddValidator');
                    if (agentValidator.valid === 'valid') {
                        return true;
                    }
                    else {
                        agentValidator.showMessages();
                        agentValidator.focusOn('@firstInvalidShown');
                        return false;
                    }
                }

                self.connected = function () { 
                    if (sessionStorage.getItem("userName")==null) {
                        oj.Router.rootInstance.go('signin');
                    }
                    else{
                        app.onAppSuccess();        
                        self.getAgents();              
                    }
                };
            }
        }
        return AgentSetupModel;
    }
);
